import { departments } from './knowledge.mjs'
import { roleProfile } from './profile.mjs'
import { e } from './views.mjs'

// Должность задаёт тему одного занятия. Для доступа к материалам и записи
// результатов по-прежнему используется рабочий профиль сотрудника.
const examples=new Map(departments.flatMap(d=>d.roles.map(role=>[role,roleProfile(d.id,role)])))
export function targetGoal(target){
  const example=examples.get(target)
  return example?target+' · '+example.goal:''
}
export const targetSkill=target=>examples.get(target)?.question||''

export function roleField(s,st){
  const current=s.thread.role
  const selected=examples.has(st.target)&&st.target!==current?st.target:''
  return `<label for="ln-role">Должность для этого урока</label>
    <select id="ln-role" name="target" aria-describedby="ln-role-note">
      <option value="" ${selected?'':'selected'}>Текущая · ${e(current)}</option>
      ${departments.map(d=>`<optgroup label="${e(d.name)}">${d.roles.filter(role=>role!==current)
        .map(role=>`<option value="${e(role)}" ${selected===role?'selected':''}>${e(role)}</option>`).join('')}</optgroup>`).join('')}
    </select>
    <small id="ln-role-note">Можно разобрать задачу другой должности. Ваш профиль и доступ к материалам сохранятся.</small>`
}
