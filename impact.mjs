import {e} from './views.mjs'
import {button as b,card,line,grid,input,select,date,form} from './panels.mjs'
import {riskReason} from './privacy.mjs'
import {sections,obstacles} from './team-rules.mjs'

const periods={7:'7 дней',30:'30 дней',90:'90 дней'}
export function measure(data){
 const number=(field,min,max)=>{
  const raw=data[field],n=Number(raw)
  if(!['number','string'].includes(typeof raw)||String(raw).trim()===''||!Number.isInteger(n)||n<min||n>max)throw Error('Проверьте число задач, время и возвраты. Возвратов не может быть больше, чем задач.')
  return n
 }
 const title=String(data.title||'').trim()
 if(!title||title.length>100||riskReason(title)||!Object.hasOwn(periods,data.period))throw Error('Укажите период и короткое название без личных данных.')
 const period=Number(data.period),count=number('count',1,100000)
 const before=number('before',1,10080),after=number('after',0,10080),setup=number('setup',0,1000000)
 const oldErrors=number('oldErrors',0,count),newErrors=number('newErrors',0,count)
 const gross=count*(before-after),net=gross-setup
 const advice=newErrors>oldErrors?'Возвратов стало больше. Проверьте причины до расширения.':
  net>0?'Время сократилось. Повторите замер на следующей группе задач.':
  gross>0?'Настройка пока не окупилась. Для окупаемости нужно задач — '+Math.ceil(setup/(before-after))+'.':
  'Экономии времени нет. Проверьте, где требуется ручная доработка.'
 return {title,period,count,before,after,setup,oldErrors,newErrors,net,gross,advice}
}
export function impactForm(value={},source=''){
 const [section,kind]=source.split('|')
 const suggested=Object.hasOwn(sections,section)&&Object.hasOwn(obstacles,kind)?sections[section]+' · '+obstacles[kind]:''
 const field=(k,label,min=0,max=10080)=>input(k,label,8,value[k]??'',`type="number" step="1" min="${min}" max="${max}" required`)
 return form('effect','<p>Сравните одинаковое число похожих задач с одним критерием приёмки. Включите в среднее время проверку и исправления.</p>'+
 input('title','Что автоматизировали',100,value.title||suggested)+
 grid(select('period','Период для каждой группы',periods,value.period||7),field('count','Задач в каждой группе',1,100000))+
 grid(field('before','До · минут на задачу',1),field('after','После · минут на задачу'),
 field('oldErrors','До · задач с возвратом'),field('newErrors','После · задач с возвратом'))+
 field('setup','Разовая настройка, минут',0,1000000)+
 '<small>Укажите 0, если затрат или возвратов не было. Только в этом браузере для выбранного рабочего профиля.</small>',
 'Сохранить замер',value.id)
}
export function measurements(rows,portal){
 const list=rows.filter(x=>x.portal===portal)
 return `<details class="hm-impact" ${list.length?'open':''}><summary>Эффект автоматизации · ${list.length}</summary>
 <p>Проверьте, сэкономили ли время без потери качества. Число отметок о проблеме и количество выполненных задач учитываются отдельно.</p>
 ${line(b('effect-start','Добавить замер','',true))}${grid(...list.map(x=>card(x.title,
 `<small>Ручной замер · ${date(x.at)} · по ${x.count} задач за ${x.period} дней</small>
 <p>До — ${x.before*x.count} мин. После — ${x.after*x.count} мин и ещё ${x.setup} мин на настройку.</p>
 <strong>${x.net>0?'Сэкономлено':x.net<0?'Потрачено дополнительно':'Разница'} · ${Math.abs(x.net)} мин</strong>
 <p>Задач с возвратом · ${x.oldErrors} → ${x.newErrors}</p><p>${e(x.advice)}</p>`+
 line(b('effect-edit','Исправить',x.id),b('effect-remove','Удалить замер',x.id)))))}</details>`
}
export function restoreMeasurements(items){
 if(!Array.isArray(items))return []
 return items.slice(0,100).flatMap(x=>{
  try{
   if(typeof x?.id!=='string'||!Number.isSafeInteger(x.at)||x.at<1||x.at>8640000000000000)return []
   return [{...measure(x),id:x.id,at:x.at,portal:!!x.portal}]
  }catch{return []}
 })
}
