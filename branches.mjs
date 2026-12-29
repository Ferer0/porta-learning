import { isReference } from './graph.mjs'
import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'

// Ссылки на ячейки остаются на устройстве. После удаления ветки чат не меняет режим.
export function branchNodes({thread,state}){
  const index=new Map(state.notes.map(x=>[x.id,x]))
  const allowed=new Set()
  return (thread.branch||[]).map(id=>index.get(id)).filter((n,pos)=>{
    if(!n||isReference(n,state.notes)||pos>0&&!allowed.has(n.parentId))return false
    allowed.add(n.id)
    return true
  })
}
export function branchPanel(s){
  if(!s.thread.branch)return ''
  const nodes=branchNodes(s)
  if(!nodes.length)return '<p class="branch-empty">Ячейки больше недоступны. <a href="#notes">К закладкам</a></p>'
  return `<details class="branch-ref" ${s.thread.messages.length?'':'open'}><summary>${i('Network',18)}<span>${e(nodes[0].title)}</span><small>${nodes.length} · Личная ветка</small>${i('ChevronDown',16)}</summary>
    <div>${nodes.map((x,j)=>btn('branch-cell',x.title,'','branch-cell',j)).join('')}</div>
    <p>Откройте ячейку или введите слово для поиска в этой ветке. Текст остаётся на устройстве.</p></details>`
}
const words=str=>str.toLowerCase().replaceAll('ё','е').match(/[\p{L}\d]+/gu)||[]
export function askBranch(s,question,choice){
  const nodes=branchNodes(s)
  const prompt=words(question)
  const index=nodes.findIndex(n=>n.id===s.thread.focusId)
  let cell=nodes[choice]
  if(choice===undefined){
    if(/^(дальше|далее|следующ|начать)/iu.test(question)){
      cell=nodes[index+1]
      if(!cell)return {text:'Вы дошли до конца ветки. Можно открыть другую ячейку или добавить свой вывод в закладки.',note:true}
    }else{
      const terms=prompt.filter(w=>w.length>=2&&!['что','как','или','это','для','мне','чем','где','какой','покажи'].includes(w))
      const results=nodes.map(n=>{
        const title=words(n.title),body=words(n.text)
        const score=terms.reduce((v,w)=>v+(title.includes(w)?3:body.includes(w)?1:0),0)
        return {n,score}
      }).sort((a,b)=>b.score-a.score)
      cell=results[0]?.score?results[0].n:null
    }
  }
  if(!cell)return {text:'В этой личной ветке совпадений нет. Уточните ключевое слово или выберите ячейку над сообщениями.',note:true}
  s.thread.focusId=cell.id
  return {text:cell.text,branchTitle:cell.title,branchCell:cell.id,more:nodes.at(-1)!==cell}
}
