import React, { useEffect, useRef, useState } from 'react'

const RECALL_SVG = `<svg viewBox="0 0 260 120" xmlns="http://www.w3.org/2000/svg">
  <g font-family="JetBrains Mono, monospace" font-size="8" fill="#9297a8">
    <line x1="34" y1="12" x2="34" y2="96" stroke="#2c303d"/>
    <line x1="34" y1="96" x2="248" y2="96" stroke="#2c303d"/>
    <text x="8" y="16">100</text><text x="12" y="98">0</text>
    <rect x="52"  y="54" width="30" height="42" fill="#57b6a6"/><text x="52" y="110">naive</text>
    <rect x="104" y="40" width="30" height="56" fill="#57b6a6"/><text x="100" y="110">local</text>
    <rect x="156" y="34" width="30" height="62" fill="#7fa8d8"/><text x="152" y="110">global</text>
    <rect x="208" y="20" width="30" height="76" fill="#f0b445"/><text x="204" y="110">hybrid</text>
    <text x="52" y="50" fill="#e8e9f0">51</text><text x="104" y="36" fill="#e8e9f0">67</text>
    <text x="156" y="30" fill="#e8e9f0">74</text><text x="208" y="16" fill="#1a1608" font-weight="700">89</text>
  </g></svg>`;

const CORPUS = [
  { id:'c1', docId:'eval', doc:'eval_report.pdf', type:'text', page:1, cap:'Abstract',
    text:'We evaluate four retrieval modes on a 1,200-question benchmark spanning text, tables, and figures. Hybrid retrieval — fusing dense vector similarity with knowledge-graph traversal — outperforms every single-strategy baseline on answer accuracy while keeping latency within interactive limits.' },
  { id:'c2', docId:'eval', doc:'eval_report.pdf', type:'table', page:3, cap:'Table 1 — Accuracy and latency by mode',
    table:{ head:['Mode','Accuracy','P95 latency'], rows:[['Naive','71.4%','96 ms'],['Local','83.0%','128 ms'],['Global','86.1%','171 ms'],['Hybrid','94.2%','142 ms']] },
    text:'Table 1. Accuracy and P95 latency by retrieval mode. Naive 71.4% / 96ms. Local 83.0% / 128ms. Global 86.1% / 171ms. Hybrid 94.2% accuracy at 142ms P95 latency — the best accuracy, and lower latency than global.' },
  { id:'c3', docId:'eval', doc:'eval_report.pdf', type:'figure', page:4, cap:'Figure 2 — Recall@10 by mode',
    svg:RECALL_SVG,
    text:'Figure 2. Recall@10 by retrieval mode (percentage of relevant chunks found in the top 10). Naive 51, Local 67, Global 74, Hybrid 89. Hybrid recovers 38 points more recall than naive, and 15 more than global.' },
  { id:'c4', docId:'eval', doc:'eval_report.pdf', type:'text', page:6, cap:'Conclusion',
    text:'Hybrid retrieval is the recommended default. Its recall advantage is largest on multi-hop questions and on queries whose answer lives in a table or figure rather than prose, where naive dense retrieval frequently misses the relevant chunk entirely.' },
  { id:'a1', docId:'arch', doc:'architecture.md', type:'text', page:1, cap:'Pipeline stages',
    text:'The pipeline has four stages: (1) parsing decomposes a document into text blocks, tables, figures, and equations; (2) analysis captions each non-text element with a vision or table model; (3) a knowledge graph links entities across modalities; (4) retrieval fuses vector search with graph traversal at query time.' },
  { id:'a2', docId:'arch', doc:'architecture.md', type:'text', page:2, cap:'Cross-modal linking',
    text:'Every extracted element becomes a graph node. A figure caption that names a metric is linked to the table row reporting that metric via a shared-entity edge, so a query about the metric can pull both the figure and the table together even when they sit on different pages.' },
  { id:'f1', docId:'faq', doc:'faq.md', type:'text', page:1, cap:'Why citations?',
    text:'Citations exist so a reader can verify an answer instead of trusting it. Each claim carries a bracketed marker pointing to the chunk it came from; if a claim has no marker, it is not supported by the retrieved context and should be treated with suspicion.' },
  { id:'f2', docId:'faq', doc:'faq.md', type:'text', page:2, cap:'What if the answer is not in the corpus?',
    text:'If none of the retrieved chunks contain the answer, the system says so plainly rather than guessing. Refusing to fabricate is preferred over a fluent but unsupported response.' },
];
const DOC_META = { eval:'eval_report.pdf', arch:'architecture.md', faq:'faq.md' };
const SUGGESTED = [
  'How does hybrid retrieval compare to naive on accuracy and latency?',
  'What does Figure 2 show about recall?',
  'When does hybrid help most, and why?',
  'How does the pipeline link a figure to a table?',
];

const STOP = new Set('a an and are as at be by for from has have how in into is it its of on or that the their to was were what when which who why with does do this these those about across between within'.split(' '));
function toks(s){return (s.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(w=>w.length>2&&!STOP.has(w));}
function retrieve(query,k=4){
  const q=toks(query); if(!q.length) return [];
  const scored = CORPUS.map(ch=>{const body=toks(ch.text), cap=toks(ch.cap);let s=0;for(const t of q){ for(const w of body) if(w===t) s+=1; for(const w of cap) if(w===t) s+=2.2;} if(ch.type==='table'||ch.type==='figure') s*=1.05; return {ch,s};}).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,k);
  const max = scored.length?scored[0].s:1;
  return scored.map(x=>({...x.ch, score:x.s, rel:Math.max(.28, x.s/max)}));
}

function esc(s){return s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
function inline(s){return esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[(\d+)\]/g,(_,n)=>`<span class="cite" data-n="${n}">[${n}]</span>`);} 
function toHtml(t){const blocks=t.trim().split(/\n{2,}/);let out='';for(const b of blocks){const lines=b.split('\n');if(lines.every(l=>/^\s*[-•]\s+/.test(l))) out+='<ul>'+lines.map(l=>`<li>${inline(l.replace(/^\s*[-•]\s+/,''))}</li>`).join('')+'</ul>'; else out+=`<p>${inline(b.replace(/\n/g,' '))}</p>`;}return out;}
function renderTableHtml(table){
  let html='<table><thead><tr>';
  for(const h of table.head) html+='<th>'+h+'</th>';
  html+='</tr></thead><tbody>';
  for(const r of table.rows){
    html+='<tr>';
    for(const x of r) html+='<td>'+x+'</td>';
    html+='</tr>';
  }
  html+='</tbody></table>';
  return html;
}

export default function Rag(){
  const [query,setQuery]=useState('');
  const [thread,setThread]=useState([]);
  const [sources,setSources]=useState([]);
  const taRef = useRef();

  useEffect(()=>{ setThread([]); },[]);

  function renderCorpus(){
    return Object.keys(DOC_META).map(d=>{
      const name=DOC_META[d]; const ext=name.split('.').pop(); const base=name.slice(0,-(ext.length+1));
      return (<div className="doc" key={d}><div className="doc-name">▸ {base}<span className="ext">.{ext}</span></div></div>)
    });
  }

  function ask(q){
    if(!q) return;
    setThread(t=>[...t,{role:'user',text:q}]);
    const srcs = retrieve(q,4); setSources(srcs);
    // mock model reply for now
    setTimeout(()=>{
      const text = srcs.length?`Answer grounded in sources ${srcs.map((s,i)=>`[${i+1}]`).join('')}`:'I could not find the answer in the corpus.';
      setThread(t=>[...t,{role:'assistant',text}]);
    },700);
  }

  return (
    <div id="app">
      <aside className="rail left"><div className="rail-head"><div className="brand"><span className="dot"></span>Provenance<small>RAG · CITED</small></div></div><div className="rail-scroll"><p className="eyebrow">Knowledge base</p><div id="corpus">{renderCorpus()}</div></div></aside>
      <main className="chat">
        <div className="chat-top"><div><h1>Ask the corpus</h1><div className="sub">answers grounded in retrieved chunks — every claim links to its source</div></div>
          <div className="pipe"><b>retrieve</b><span className="arw">→</span><b>read</b><span className="arw">→</span><b>cite</b>
            <button className="mtoggle" onClick={()=>{}}>{'Sources'}</button>
          </div>
        </div>

        <div className="chat-scroll" id="scroll"><div className="thread" id="thread">
          {thread.length===0? (
            <div className="empty" id="empty"><h2>Answers you can <em>trace back.</em></h2><p>This is a multimodal RAG chat over a small built-in library of text, a table, and a figure. Ask something — it retrieves the relevant chunks, then answers with clickable citations that light up the exact source.</p>
              <div className="chips">{SUGGESTED.map(s=> <button key={s} className="chip" onClick={()=>{ setQuery(s); ask(s);}}>{s}</button>)}</div>
            </div>
          ) : thread.map((m,idx)=> (
            <div className={`msg ${m.role==='user'?'user':'bot'}`} key={idx}><div className="who"><span className="k"></span>{m.role==='user'?'You':'Provenance'}</div><div className="bubble" dangerouslySetInnerHTML={{__html: toHtml(m.text)}}></div></div>
          ))}
        </div></div>

        <div className="composer"><div className="composer-in">
          <textarea ref={taRef} rows={1} placeholder="Ask about the documents…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); ask(query); setQuery(''); }}} />
          <button className="send" onClick={()=>{ ask(query); setQuery(''); }} title="Send">→</button>
        </div><div className="hint">enter to send · shift+enter for newline · retrieval runs locally, generation via claude</div></div>
      </main>

      <aside className="rail right" id="srcRail"><div className="rail-head"><p className="eyebrow" style={{margin:0}}>Sources for last answer</p></div>
        <div className="rail-scroll" id="sources">
          {sources.length===0? <div className="src-empty">Retrieved chunks will appear here the moment you ask a question — ranked by match, numbered to match the citations in the answer.</div> : sources.map((c,i)=> (
            <div className={`src ${c.lit? 'lit':''}`} id={`src-${i+1}`} key={c.id}>
              <div className="src-head"><div className="src-n">{i+1}</div><div className="src-meta"><div className="src-cap">{c.cap}</div><div className="src-doc">{c.doc} · p.{c.page} · {c.type}</div></div></div>
              <div className="src-body" dangerouslySetInnerHTML={{__html: c.type==='figure'? c.svg : (c.type==='table'? renderTableHtml(c.table) : esc(c.text)) }} />
              <div className="match"><i style={{width: Math.round(c.rel*100)+'%'}}></i></div>
              <div className="match-lbl"><span>match</span><span>{(c.rel*100|0)}%</span></div>
            </div>
          ))}
        </div>
      </aside>
      <div className="scrim" id="scrim" onClick={()=>{}}></div>
    </div>
  )
}
