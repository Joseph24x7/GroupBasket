import type {Item,Order} from '../supabase/functions/basket/engine.ts'

export function parse(text: string): Item[] {
  const s = text
    .trim().replace(/[.?!]+$/, '')
    .replace(/^(?:(?:dear parents|good (?:morning|evening)|hello parents)[!,.:\s]*)+/i,'')
    .replace(
      /^[^\n]*?\b(?:bring|send|provide|need|materials|items)\b(?:\s+the following)?(?:\s+(?:materials|items))?(?:\s+(?:needed|required))?[ :\-]*/i,
      '',
    )
  const words: Record<string, number> = {
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  }
  return s
    .split(/[,;\n•]+|\s+and\s+/i)
    .map(x => x.trim().replace(/^(?:[-*]|\d+[.)](?!\d))\s*/, '').replace(/[.?!]+$/, ''))
    .filter(x=>! /^(?:dear parents|good (?:morning|evening)|please|thank you|thanks)[!,:. ]*$/i.test(x))
    .filter(Boolean)
    .map((x) => {
      const m = x.match(
        /^(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:x\s+|×\s*|\s+)(.+)$/i,
      )
      const suffix = !m && x.match(/^(.+?)\s*(?:[-–:]\s*|\s+[x×]\s*)(\d+)\s*(?:pcs?|nos?)?$/i)
      const name = (m ? m[2] : suffix ? suffix[1] : x).trim()
      return {
        name: name.charAt(0).toUpperCase() + name.slice(1),
        qty: m ? words[m[1].toLowerCase()] || Number(m[1]) : suffix ? Number(suffix[2]) : 1,
      }
    })
    
}

export const labels = {
  open: 'Open',
  review: 'Awaiting shop',
  pay: 'Payments open',
  packing: 'Packing',
  ready: 'Ready for pickup',
  collected: 'Distributing',
  done: 'Completed',
  cancelled: 'Cancelled',
}

export function basketStatus(o:Order, shopVerified:boolean, now=Date.now()){
 const n=o.members.reduce((sum,m)=>sum+m.qty,0)
 const beforeHandover=now<o.when
 const open=o.stage==='open'&&now<o.closes
 const full=n>=o.capacity
 const paused=(!!o.leadUnavailable || (!!o.shop&&!shopVerified)) && !['collected','done','cancelled'].includes(o.stage)
 const expired=!beforeHandover && ['open','review','pay'].includes(o.stage)
 const available=!paused && !expired
 const canJoin=open && !full && available
 const badge=paused?'On hold':expired?'Deadline passed':o.stage!=='open'? labels[o.stage] : !open?'Joining closed':full?'Full':'Open'
 return {n,open,full,canJoin,paused,expired,available,badge}
}

export function route(hash:string) {
 const params = new URLSearchParams(hash.slice(1))
 const invite=params.get('join')||''
 const page=hash==='#new'?'new':params.get('basket')||invite||'orders'
 return {page, invite}
}

export function materialProblem(items:Item[]){
 if(items.length>30)return 'A kit can contain up to 30 materials. Remove extra items or split the list.'
 if(items.some(i=>i.name.trim().length>65))return 'Shorten the highlighted material names to 65 characters.'
 if(items.some(i=>!Number.isInteger(i.qty)||i.qty<1||i.qty>100))return 'Use quantities from 1 to 100. Check the highlighted materials.'
 return ''
}
