// Локальный импорт только для предварительного просмотра. Содержимое файла
// никогда не становится разметкой страницы. Произвольные части архива не читаем.
const limit = 16000
const mib = 1024 * 1024
const manual = 'Вставьте видимый текст вручную.'
class ImportError extends Error {}
function requireFile(ok,reason='Не удалось разобрать структуру документа. '+manual) {
  if (!ok) throw new ImportError(reason)
}
const fits = size => requireFile(size<=limit,'В работе больше 16 000 символов. Вставьте нужный фрагмент вручную.')
function utf8(bytes) {
  try {return new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r\n?/g,'\n')}
  catch {throw new ImportError('Нужен файл в кодировке UTF-8. '+manual)}
}

// Прерываем распаковку при превышении заявленного размера, в том числе
// при поддельных длинах. Небольшие порции ограничивают пиковую память.
async function inflate(bytes,length) {
  requireFile(typeof DecompressionStream==='function','В этом браузере нет распаковки документов. '+manual)
  let pos=0, offset=0
  const source = new ReadableStream({pull(controller){
    if(pos>=bytes.length)return controller.close()
    controller.enqueue(bytes.subarray(pos,pos+2048))
    pos+=2048
  }})
  const reader=source.pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const result=new Uint8Array(length)
  try {
    for(;;) {
      const {value,done}=await reader.read()
      if(done)break
      requireFile(offset+value.length<=length)
      result.set(value,offset)
      offset+=value.length
    }
  } finally {await reader.cancel().catch(()=>{})}
  requireFile(offset===length)
  return result
}

function checksum(bytes) {
  let crc=-1
  for(const byte of bytes){
    crc^=byte
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  return ~crc>>>0
}

function archive(bytes) {
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u16=i=>data.getUint16(i,true), u32=i=>data.getUint32(i,true)
  const entries=new Map()
  const end=bytes.length-22
  requireFile(end>=0 && u32(end)===0x06054b50 && !u16(end+20) && !u32(end+4))
  const count=u16(end+10), directory=u32(end+16)
  requireFile(count<=256 && u16(end+8)===count && directory+u32(end+12)===end)
  let at=directory, budget=4*mib
  for(let i=0;i<count;i++){
    requireFile(at+46<=end && u32(at)===0x02014b50)
    const name=utf8(bytes.subarray(at+46,at+46+u16(at+28)))
    requireFile(!entries.has(name) && !u16(at+34))
    entries.set(name,at)
    at+=46+u16(at+28)+u16(at+30)+u16(at+32)
  }
  requireFile(at===end)
  return async (name,root,optional=false)=>{
    const p=entries.get(name)
    if(p===undefined && optional)return
    requireFile(p!==undefined)
    const h=u32(p+42), size=u32(p+24), packed=u32(p+20), method=u16(p+10)
    requireFile(h+30<=directory && u32(h)===0x04034b50 && !(u16(p+8)&0x41) && u16(p+8)===u16(h+6))
    requireFile([0,8].includes(method) && u16(h+8)===method)
    const start=h+30+u16(h+26)+u16(h+28)
    requireFile(start+packed<=directory && utf8(bytes.subarray(h+30,h+30+u16(h+26)))===name)
    budget-=size
    requireFile(size<=2*mib && budget>=0 && size<=packed*300,'Слишком большой объём данных в документе. '+manual)
    const slice=bytes.subarray(start,start+packed)
    const raw=method===8?await inflate(slice,size):slice
    requireFile(raw.length===size && checksum(raw)===u32(p+16))
    return xml(utf8(raw),root)
  }
}

const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}
function decode(text) {
  return text.replace(/&(?:(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-fA-F]{1,6});)?/g,(_,name)=>{
    requireFile(name)
    if(name[0]!=='#')return entities[name]
    return String.fromCodePoint(Number(name.slice(1).replace(/^x/,'0x')))
  })
}

// Ограниченное подмножество XML одинаково в браузере и Node. Никаких DTD,
// пользовательских сущностей, сетевых запросов или выполнения инструкций.
function xml(input,root) {
  const stack=[{children:[]}]
  let index=0, count=0
  function take(pattern){
    pattern.lastIndex=index
    const match=pattern.exec(input)
    if(match)index=pattern.lastIndex
    return match
  }
  take(/<\?xml\s+[^?<>]*\?>/y)
  while(index<input.length){
    const current=stack.at(-1)
    if(input[index]!=='<'){
      const text=take(/[^<]+/y)[0]
      if(stack.length===1)requireFile(!text.trim())
      else current.text+=decode(text)
      continue
    }
    if(take(/<!--[\s\S]*?-->/y))continue
    const closing=take(/<\/([\w:.-]+)\s*>/y)
    if(closing){
      requireFile(closing[1]===current.tag)
      stack.pop()
      continue
    }
    const opening=take(/<([\w:.-]+)/y)
    requireFile(opening && ++count<=45000 && stack.length<=48)
    const tag=opening[1], attrs=Object.create(null)
    let m
    while((m=take(/\s+([\w:.-]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y))){
      requireFile(!Object.hasOwn(attrs,m[1]))
      attrs[m[1]]=decode(m[2]??m[3])
    }
    const end=take(/\s*(\/?)>/y)
    requireFile(end)
    // У одноимённых полей из расширений Office может быть другой смысл.
    const prefix=tag.slice(0,tag.lastIndexOf(':')+1)
    const own=stack.length===1||prefix===stack[1].prefix
    const node={tag,prefix,name:own?tag.slice(prefix.length):'',attrs,children:[],text:''}
    current.children.push(node)
    if(!end[1])stack.push(node)
  }
  const [doc]=stack[0].children
  requireFile(stack.length===1 && stack[0].children.length===1 && doc.name===root)
  return doc
}
const all=(node,name)=>node?.children.filter(c=>c.name===name)??[]
const child=(node,name)=>node?.children.find(c=>c.name===name)
const contains=(node,names)=>node && (names.includes(node.name)||node.children.some(c=>contains(c,names)))

async function word(read) {
  const hidden=['vanish','webHidden','specVanish']
  const styles=await read('word/styles.xml','styles',true)
  requireFile(!contains(styles,hidden),'В документе есть стили со скрытым текстом. '+manual)
  const body=child(await read('word/document.xml','document'),'body')
  requireFile(body)
  const parts=[]
  function visit(node){
    if(node.name==='r'){
      if(contains(node,hidden))return
      for(const entry of node.children){
        if(entry.name==='t')parts.push(entry.text)
        else if(['br','cr','tab'].includes(entry.name))parts.push(entry.name==='tab'?'\t':'\n')
      }
      return
    }
    if(!['body','p','hyperlink','tbl','tr','tc','ins','moveTo'].includes(node.name))return
    node.children.forEach(visit)
    if(node.name==='p')parts.push('\n')
  }
  visit(body)
  return {text:parts.join('').trim(),note:'Загружен основной текст Word. Сверьте таблицы и пропуски. Изображения, примечания и колонтитулы исключены.'}
}

function richText(node){
  return node?.children.map(c=>c.name==='t'?c.text:c.name==='r'?child(c,'t')?.text:'').join('')??''
}
const hidden=value=>['1','true','on'].includes(value?.toLowerCase())
function sheetText(sheet,strings){
  const defaults=child(sheet,'sheetFormatPr')?.attrs
  requireFile(!hidden(defaults?.zeroHeight) && Number(defaults?.defaultColWidth)!==0)
  const blocked=new Uint8Array(16385)
  for(const columns of all(sheet,'cols'))for(const {attrs} of all(columns,'col')){
    if(hidden(attrs.hidden)||Number(attrs.width)===0){
      const first=Number(attrs.min), last=Number(attrs.max)
      requireFile(Number.isInteger(first)&&Number.isInteger(last)&&first>=1&&last>=first&&last<blocked.length)
      blocked.fill(1,first,last+1)
    }
  }
  const rows=[]
  let size=0
  for(const row of all(child(sheet,'sheetData'),'row')){
    if(hidden(row.attrs.hidden)||Number(row.attrs.ht)===0)continue
    let col=0, previous=0, line=''
    for(const c of all(row,'c')){
      const {r,t}=c.attrs
      if(r){
        requireFile(/^[A-Z]{1,3}\d{1,7}$/.test(r))
        col=[...r.match(/^[A-Z]+/)[0]].reduce((n,letter)=>n*26+letter.charCodeAt(0)-64,0)
      }else col++
      requireFile(col<blocked.length && col>previous)
      if(blocked[col]||child(c,'f')||t==='str')continue
      let value=child(c,'v')?.text
      if(t==='inlineStr')value=richText(child(c,'is'))
      else if(t==='s'){
        requireFile(/^\d+$/.test(value)&&strings[Number(value)]!==undefined)
        value=strings[Number(value)]
      }
      if(!value)continue
      const gap=col-(previous||1)
      fits(size+line.length+gap+value.length)
      line+='\t'.repeat(gap)+value
      previous=col
    }
    if(line.trim()){rows.push(line);size+=line.length+1}
  }
  return rows.join('\n')
}

async function excel(read){
  const book=await read('xl/workbook.xml','workbook')
  const rels=new Map()
  for(const {attrs} of all(await read('xl/_rels/workbook.xml.rels','Relationships'),'Relationship')){
    requireFile(attrs.Id && !rels.has(attrs.Id))
    rels.set(attrs.Id,attrs)
  }
  const styles=await read('xl/styles.xml','styleSheet',true)
  for(const {attrs} of all(child(styles,'numFmts'),'numFmt')){
    requireFile(!/(^;|;;|;$|"")/.test(attrs.formatCode),'В книге есть форматы, скрывающие значения. '+manual)
  }
  const strings=all(await read('xl/sharedStrings.xml','sst',true),'si').map(richText)
  const parts=[], used=new Set()
  for(const {attrs} of all(child(book,'sheets'),'sheet')){
    if(attrs.state && attrs.state!=='visible')continue
    const relation=rels.get(attrs['r:id'])
    requireFile(attrs.name && relation && (!relation.TargetMode||relation.TargetMode==='Internal') &&
      /^(?:\/xl\/)?worksheets\/sheet\d+\.xml$/.test(relation.Target))
    const path='xl/'+relation.Target.replace(/^\/xl\//,'')
    requireFile(!used.has(path))
    used.add(path)
    const result=sheetText(await read(path,'worksheet'),strings)
    if(result)parts.push('Лист «'+attrs.name+'»\n'+result)
  }
  return {text:parts.join('\n\n'),note:'Загружены значения видимых ячеек Excel без формул и оформления. Сверьте даты, проценты и пропуски с оригиналом.'}
}

export async function readWorkFile(file) {
  try{
    const ext=file?.name?.match(/\.(txt|csv|md|docx|xlsx)$/i)?.[1].toLowerCase()
    requireFile(ext,'Выберите TXT, CSV, MD, DOCX или XLSX. '+manual)
    requireFile(file.size>0 && file.size<=2*mib,'Выберите непустой файл до 2 МБ.')
    const bytes=new Uint8Array(await file.arrayBuffer())
    requireFile(bytes.length===file.size)
    const result=ext==='docx'?await word(archive(bytes)):ext==='xlsx'?await excel(archive(bytes)):
      {text:utf8(bytes),note:'Проверьте загруженный текст и уберите личные данные.'}
    fits(result.text.length)
    requireFile(result.text.trim(),'В файле нет доступного текста. '+manual)
    requireFile(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(result.text),'В тексте есть скрытые символы. '+manual)
    return result
  }catch(error){
    if(error instanceof ImportError)throw error
    throw new ImportError('Не удалось прочитать файл. '+manual)
  }
}
