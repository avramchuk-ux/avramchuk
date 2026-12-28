/* Dependency-free static publishing. CMS JSON is the only content source.
 * Netlify runs this on every publish; never edits source content or templates. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {home,esc,headerFooter,footer}=require('../site.js');
const {merge,tr}=require('../bilingual.js');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'dist');
const origin='https://avramchuk.pl';
const pages=['index','about','books','research','publications','teaching','talks','cv','news','contact'];
const datasets=['site','about','books','research','publications','teaching','talks','cv','news'];
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,s)=>fs.writeFileSync(path.join(out,p),s,'utf8');
const en=Object.fromEntries(datasets.map(n=>[n,JSON.parse(read(`content/${n}.json`))]));
const pl=Object.fromEntries(datasets.map(n=>[n,merge(n,en[n],JSON.parse(read(`content/pl/${n}.json`)))]));
function url(lang,page){return `${origin}/${lang==='pl'?'pl/':''}${page==='index'?'':page}`;}
function cleanLinks(html,lang){return html.replace(/\bhref=(['"])(index|about|books|research|publications|teaching|talks|cv|news|contact)\.html([#?][^'"]*)?\1/g,(_,q,name,suffix)=>`href=${q}/${lang==='pl'?'pl/':''}${name==='index'?'':name}${suffix||''}${q}`);}
// Use existing home renderer to populate the existing HTML template; no duplicated copy.
async function renderHome(html,data,lang){
  const fields=new Map();
  const mock={querySelector(selector){
    const id=selector.slice(1);
    if(!fields.has(id))fields.set(id,{});
    const slot=fields.get(id);
    return {set textContent(v){slot.value=esc(v);},set innerHTML(v){slot.value=v;}};
  }};
  await home(data.site,[data.books,data.research,data.publications],mock,lang);
  for(const [id,slot] of fields){
    if(slot.value===undefined)continue;
    // These are empty or plain-text slots in the original homepage templates.
    const re=new RegExp(`(<([a-z][a-z0-9]*)\\b[^>]*\\bid="${id}"[^>]*>)([^<]*)(</\\2>)`,'i');
    if(!re.test(html))throw new Error(`Homepage template slot missing: ${lang}/${id}`);
    let value=slot.value;
    if(lang==='pl')value=value.replace(/>About</g,'>O książce<').replace(/>Read more →</g,'>Czytaj więcej →<').replace(/>Publisher</g,'>Wydawca<');
    html=html.replace(re,(_,open,tag,old,close)=>open+value+close);
  }
  return html;
}
function staticHeader(data,lang,page){
  const menu=[['about','About'],['news','News'],['research','Research'],['publications','Publications'],['teaching','Teaching'],['talks','Talks & Media'],['cv','CV'],['contact','Contact']];
  const nav=menu.map(([key,label])=>`<a href="${key}.html"${key===page?' aria-current="page"':''}>${esc(lang==='pl'?tr(label):label)}</a>`).join('');
  return headerFooter().replace(/(<nav\b[^>]*)(>)[\s\S]*?<\/nav>/,(_,start,end)=>`${start} data-updated-nav="1">${nav}</nav>`).replace('>Oleksandr Avramchuk</a>',`>${esc(data.site.name)}</a>`);
}
function staticFooter(data,lang){
  const s=data.site;
  const links=[s.email?`<a href="mailto:${esc(s.email)}">${lang==='pl'?'E-mail':'Email'}</a>`:'',...[['ORCID',s.orcid_url],['Google Scholar',s.scholar_url],['Profile',s.profile_url]].filter(x=>x[1]).map(([label,href])=>`<a href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`) ].filter(Boolean).join(' · ');
  return footer().replace('>Oleksandr Avramchuk</span>',`>${esc(s.name)}</span>`).replace('>University of Warsaw</span>',`>${esc(s.institution)}</span>`).replace('Add contact links in /admin',links);
}
async function main(){
  // Only after all JSON has been parsed successfully do we rebuild the output.
  fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});fs.mkdirSync(path.join(out,'pl'));
  for(const item of ['admin','assets','content','styles.css','site.js','bilingual.js','news-contact.js','news-contact.css','robots.txt','_redirects'])fs.cpSync(path.join(root,item),path.join(out,item),{recursive:true});
  for(const f of fs.readdirSync(root).filter(n=>/^google[\da-f]+\.html$/i.test(n)))fs.copyFileSync(path.join(root,f),path.join(out,f));
  for(const [lang,data] of [['en',en],['pl',pl]]){
    const dir=lang==='pl'?'pl/':'';
    // Safe even when an edited string contains HTML-like text or a closing script tag.
    const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
    for(const page of pages){
      let html=read(`${dir}${page}.html`);
      html=html.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi,'').replace(/<link\b[^>]*\brel=["']alternate["'][^>]*\bhreflang=["'][^"']+["'][^>]*>/gi,'');
      const metadata=`<link rel="canonical" href="${url(lang,page)}">\n<link rel="alternate" hreflang="en" href="${url('en',page)}">\n<link rel="alternate" hreflang="pl" href="${url('pl',page)}">\n<link rel="alternate" hreflang="x-default" href="${url('en',page)}">\n`;
      html=html.replace(/<\/head>/i,metadata+'</head>');
      if(page==='index')html=await renderHome(html,data,lang);
      html=html.replace(/(<body\b[^>]*>)/i,(_,tag)=>tag+staticHeader(data,lang,page));
      // Insert before the first local application script so both language and content loaders can read it.
      html=html.replace(/(<script\s+src=["'](?:\.\.\/)?bilingual\.js["'][^>]*>)/i,(_,tag)=>`<script type="application/json" id="avramchuk-content">${json}</script>\n${tag}`);
      if(!html.includes('id="avramchuk-content"'))throw new Error(`Content insertion failed: ${dir}${page}`);
      html=html.replace(/<\/main>/i,()=>'</main>'+staticFooter(data,lang));
      html=cleanLinks(html,lang);
      // Root-relative application assets also work at legacy trailing-slash URLs.
      html=html.replace(/\b(src|href)=(['"])(?:\.\.\/)?(styles\.css|news-contact\.css|bilingual\.js|site\.js)\2/g,(_,attr,q,file)=>`${attr}=${q}/${file}${q}`);
      write(`${dir}${page}.html`,html);
    }
  }
  let sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';
  for(const lang of ['en','pl'])for(const page of pages){sitemap+=`  <url><loc>${url(lang,page)}</loc><xhtml:link rel="alternate" hreflang="en" href="${url('en',page)}"/><xhtml:link rel="alternate" hreflang="pl" href="${url('pl',page)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${url('en',page)}"/></url>\n`;}
  write('sitemap.xml',sitemap+'</urlset>\n');
  console.log(`Built ${pages.length*2} public pages, embedded validated CMS data, static EN/PL homepages and sitemap.`);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
