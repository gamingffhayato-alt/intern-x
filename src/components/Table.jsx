import React,{useState,useRef,useEffect} from 'react'
import {ArrowDown,ArrowUp,ChevronsUpDown,ChevronLeft,ChevronRight,Search,ListFilter} from 'lucide-react'
import {sortedRows} from '../lib/insights'
import {Button,Empty} from './UI'

export function SearchBox({value,onChange,placeholder}){
  return <label className="search"><Search size={15}/><input type="search" value={value} aria-label={placeholder}
    placeholder={placeholder} onChange={e=>onChange(e.target.value)}/></label>
}
export function Filter({label,value,onChange,children}){
  return <label className="filter"><ListFilter size={14}/><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{children}</select></label>
}
export function ClearFilters({onClear}){
  return <Empty title="No records match these filters."><Button kind="secondary" onClick={onClear}>Clear filters</Button></Empty>
}
export function Table({label,rows,columns,initial=[],onOpen,empty,compact=false,limit=20}){
  const [[key,dir],setSort]=useState(initial)
  const [page,setPage]=useState(0)
  const scroller=useRef(null)
  const ids=rows.map(row=>row.id).join(',')
  useEffect(()=>{setPage(0)},[ids])
  useEffect(()=>{if(scroller.current)scroller.current.scrollTop=0},[page,key,dir,ids])
  const active=columns.find(c=>c.key===key)
  const sorted=sortedRows(rows,active?.sort,dir)
  const last=Math.max(0,Math.ceil(rows.length/limit)-1)
  const index=Math.min(page,last),start=index*limit
  const visible=sorted.slice(start,start+limit)
  const sortBy=c=>{
    setPage(0)
    setSort([c.key,key===c.key?(dir==='asc'?'desc':'asc'):(c.direction||'asc')])
  }
  if(!rows.length)return empty||<Empty title="No records available."/>
  return <>
    <div ref={scroller} className={'table-scroll '+(compact?'compact':'')} tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label}>
        <thead><tr>{columns.map(c=>{
          const selected=c.key===key
          const Icon=selected?(dir==='asc'?ArrowUp:ArrowDown):ChevronsUpDown
          return <th key={c.key} scope="col" className={c.className} aria-sort={c.sort?(selected?(dir==='asc'?'ascending':'descending'):'none'):undefined}>
            {c.sort?<button title={'Sort by '+c.label} onClick={()=>sortBy(c)}>{c.label}<Icon size={12}/></button>:c.label}
          </th>
        })}</tr></thead>
        <tbody>{visible.map(row=><tr key={row.id} onClick={onOpen?e=>{
          if(!e.target.closest('a,button,input,select'))onOpen(row)
        }:undefined} className={onOpen?'clickrow':''}>
          {columns.map((c,i)=><td key={c.key} className={c.className}>
            {!i&&onOpen?<button type="button" className="rowtitle" onClick={()=>onOpen(row)}>{c.render(row)}</button>:c.render(row)}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>
    {!compact&&<div className="tablefoot"><span>{start+1}–{start+visible.length} of {rows.length}</span>
      {last>0&&<div className="actions"><button aria-label="Previous page" className="icon" disabled={!index} onClick={()=>setPage(index-1)}><ChevronLeft/></button>
        <button aria-label="Next page" className="icon" disabled={index===last} onClick={()=>setPage(index+1)}><ChevronRight/></button></div>}
    </div>}
  </>
}

export function StatusFilter(props){
  return <Filter label="Application status" {...props}><option value="">All statuses</option>
    {['Applied','Shortlisted','Interview','Placed','Rejected','Withdrawn'].map(s=><option key={s} value={s.toLowerCase()}>{s}</option>)}
  </Filter>
}
export function PeriodFilter(props){
  return <Filter label="Application period" {...props}><option value="">All dates</option>
    {[7,30,90].map(d=><option key={d} value={d}>Last {d} days</option>)}
  </Filter>
}
