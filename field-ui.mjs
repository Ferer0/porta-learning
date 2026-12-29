import { e,btn } from './views.mjs'
import { icon } from './icons.mjs'

export const b=(name,title,id='',style='button',glyph='')=>btn('field-'+name,title,glyph,style,id)
export const row=(...values)=>'<div class="fd-actions">'+values.join('')+'</div>'
export const ok=(label,glyph='Check')=>`<button type="submit" class="primary">${icon(glyph,17)}${e(label)}</button>`
export const check=(name,label,required=false,checked=false)=>`<label class="fd-pick"><input type="checkbox" name="${e(name)}" ${required?'required':''} ${checked?'checked':''}><span>${e(label)}</span></label>`
export const radio=(name,options)=>options.map(([value,label])=>`<label class="fd-pick"><input type="radio" name="${e(name)}" value="${e(value)}" required><span>${e(label)}</span></label>`).join('')
export const select=(name,label,options,chosen='')=>`<label>${e(label)}<select name="${e(name)}" required>${options.map(([key,title])=>`<option value="${e(key)}" ${String(key)===String(chosen)?'selected':''}>${e(title)}</option>`).join('')}</select></label>`
export const area=(name,title,max=460,value='',required=true,rows=2,min=1)=>`<label>${e(title)}<textarea name="${e(name)}" rows="${rows}" maxlength="${max}" minlength="${min}" ${required?'required':''}>${e(value)}</textarea></label>`
export const block=(title,body,glyph='')=>`<section class="fd-card"><h3>${glyph?icon(glyph,20):''}${e(title)}</h3>${body}</section>`
export const info=value=>'<p class="fd-info">'+e(value)+'</p>'
export const date=t=>new Date(t).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
export const title=(label,help)=>'<h2>'+e(label)+'</h2><p>'+e(help)+'</p>'
