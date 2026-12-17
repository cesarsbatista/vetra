/* VETRA V2 | visão desktop/mobile e finanças familiares */
(function(){
'use strict';
const TEMP_LOCAL=window.VETRA_TEMP_LOCAL===true;
const KEY=TEMP_LOCAL?'vetra:temporary:2026-12': 'vetra:v1',ROOT=document.getElementById('main'),NAV=document.querySelector('.tabs'),HDR=document.querySelector('.app header');
const EXPENSE_CATS=['Supermercado','Alimentação e restaurantes','Moradia','Contas domésticas','Transporte','Combustível','Saúde','Farmácia','Educação','Roupas e acessórios','Beleza e cuidados pessoais','Lazer e entretenimento','Viagens','Assinaturas e serviços digitais','Impostos e taxas','Seguros','Empréstimos e financiamentos','Compras diversas','Outros'];
const INCOME_CATS=['Salário','Investimentos','Benefícios','Empréstimos','13º salário','Férias','Reembolsos','Outras receitas'];
const FIXED_CATS=['Financiamento imobiliário','Aluguel','Condomínio','Energia elétrica','Água e esgoto','Internet e telefonia','Empréstimos e consignados','Seguros','Mensalidades','Assinaturas','Impostos recorrentes','Outros'];
const BRANDS=['Visa','Mastercard','Elo','American Express','Hipercard','Diners Club','Discover','Outra'];
const BANKS=['Banco do Brasil','Itaú','Caixa','Bradesco','Nubank','Santander','Inter','C6 Bank','BTG Pactual','Sicoob','Sicredi','Riachuelo','Renner','PicPay','Mercado Pago','Outro'];
const CM=(v)=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=(v)=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'v2-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>iso(new Date());
const ym=d=>String(d||'').slice(0,7);
const addMonth=(yearmonth,offset)=>{const [y,m]=yearmonth.split('-').map(Number);const d=new Date(y,m-1+offset,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const monthTitle=s=>{const [y,m]=s.split('-').map(Number);let v=new Date(y,m-1,1).toLocaleString('pt-BR',{month:'long'});return v.charAt(0).toUpperCase()+v.slice(1)+'/'+y};
const clampDay=(y,m,day)=>Math.min(day,new Date(y,m,0).getDate());
const monthDate=(s,day)=>{const [y,m]=s.split('-').map(Number);return iso(new Date(y,m-1,clampDay(y,m,day)))};
const initial={items:[],cards:[],budgets:{},settings:{name:'Família'},accounts:[],fixed:[],investments:[]};
// Temporary local mode uses a separate key: never writes to the cloud budget.
if(TEMP_LOCAL&&!localStorage.getItem(KEY)){
 const previous=localStorage.getItem('vetra:v1');
 if(previous){try{
  const candidate=JSON.parse(previous);
  if(candidate&&typeof candidate==='object')localStorage.setItem(KEY,JSON.stringify(candidate));
 }catch(e){console.warn('Dados locais anteriores não puderam ser copiados para o modo temporário',e)}}
}
let db;try{db=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
db=normalize(db);
function normalize(data){
const a=data&&typeof data==='object'?data:{};
return {items:Array.isArray(a.items)?a.items:[],cards:Array.isArray(a.cards)?a.cards:[],budgets:a.budgets&&typeof a.budgets==='object'?a.budgets:{},settings:a.settings&&typeof a.settings==='object'?a.settings:{name:'Família'},accounts:Array.isArray(a.accounts)?a.accounts:[],fixed:Array.isArray(a.fixed)?a.fixed:[],investments:Array.isArray(a.investments)?a.investments:[]};
}
let page='movimentos',section='cartoes',month=ym(today()),editItem=null,editCard=null,editAccount=null,editFixed=null,editInvestment=null;
let mode='despesa',formPayment='Pix',creditType='avista',installmentCountChoice=2,working=false;
const opts=(arr,value)=>arr.map(x=>'<option value="'+esc(x)+'" '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('');
const field=(label,name,value='',type='text',extra='')=>'<label class="v2-field">'+esc(label)+'<input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const select=(label,name,arr,value)=>'<label class="v2-field">'+esc(label)+'<select name="'+esc(name)+'">'+opts(arr,value)+'</select></label>';
const banner=(title,subtitle='')=>'<div class="v2-heading"><div><h1>'+title+'</h1><p>'+subtitle+'</p></div></div>';
const pill=(text)=>'<span class="v2-pill">'+esc(text)+'</span>';
const action=(value,cmd,secondary=false)=>'<button class="'+(secondary?'v2-secondary':'v2-primary')+'" data-action="'+cmd+'">'+value+'</button>';
const spent=x=>x.type==='despesa'||x.type==='cartao';
const forMonth=s=>db.items.filter(x=>(x.competence||ym(x.date))===s);
const sum=a=>a.reduce((v,x)=>v+Number(x.amount||0),0);
const isCardTransaction=x=>x.payment==='Crédito'||x.type==='cartao'||(x.type==='transferencia'&&!!x.cardId);
const cardBillingMonth=x=>x.invoiceMonth||ym(x.date);
const purchaseMonth=x=>ym(x.purchaseDate||x.date);
const cardBillItems=(billingMonth,cardId)=>db.items.filter(x=>x.cardId&&isCardTransaction(x)&&cardBillingMonth(x)===billingMonth&&(!cardId||x.cardId===cardId));
const cardPayments=()=>Array.isArray(db.settings?.cardPayments)?db.settings.cardPayments:[];
const confirmedCardPaymentsForMonth=m=>cardPayments().filter(p=>p.status==='pago'&&ym(p.paidAt)===m);

function write(){
if(!TEMP_LOCAL&&window.VETRA_CLOUD?.house)window.VETRA_CLOUD.queueSave(db);
else try{localStorage.setItem(KEY,JSON.stringify(db))}
catch(err){alert('Não foi possível salvar neste navegador. Exporte um backup JSON e verifique o armazenamento do dispositivo.');console.error(err)}
render();
}
function titleNav(){
NAV.innerHTML=[['movimentos','☷','Movimentações','Movimentos'],['cartoes','▤','Cartões','Cartões'],['investimentos','◇','Investimentos','Invest.'],['configuracoes','⚙','Configurações','Ajustes']].map(n=>'<button class="tab '+(page===n[0]?'active':'')+'" data-page="'+n[0]+'"><span class="ico">'+n[1]+'</span><span data-short="'+n[3]+'">'+n[2]+'</span></button>').join('');
if(!HDR.querySelector('.v2-header-add'))HDR.innerHTML='<button class="v2-primary v2-header-add" data-action="new">＋ <span>Novo lançamento</span></button><button id="profile" type="button" hidden aria-hidden="true"></button>';
const headerAction=HDR.querySelector('.v2-header-add');
if(headerAction){
const onSettings=page==='configuracoes';
headerAction.dataset.action=onSettings?((TEMP_LOCAL||!location.search.includes('manage=1'))?'backup':'logout'):'new';
headerAction.className=(onSettings?'v2-secondary':'v2-primary')+' v2-header-add';
headerAction.innerHTML=onSettings?((TEMP_LOCAL||!location.search.includes('manage=1'))?'Exportar backup':'Sair da conta'):'＋ <span>Novo lançamento</span>';
}
HDR.querySelector('.brand small')?.remove();
}
const shortMonths=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
function monthBar(){
 const [year,m]=month.split('-').map(Number);
 return `<details class="period"><summary aria-label="Escolher período, ${monthTitle(month)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>${shortMonths[m-1]} ${year}</summary>
 <div class="period-menu"><div><button type="button" data-year="-1" aria-label="Ano anterior">‹</button><strong aria-live="polite">${year}</strong><button type="button" data-year="1" aria-label="Próximo ano">›</button></div>
 ${shortMonths.map((name,i)=>`<button type="button" data-month="${String(i+1).padStart(2,'0')}" aria-pressed="${m===i+1}">${name}</button>`).join('')}
 <button type="button" data-month="now">Mês atual</button></div></details>`;
}
document.addEventListener('click',e=>{
 const picker=ROOT.querySelector('.period[open]');if(!picker)return;
 if(!picker.contains(e.target)){picker.open=false;return}
 const {year,month:value}=e.target.dataset;
 const label=picker.querySelector('strong');
 if(year){
  label.textContent=Math.max(1000,Math.min(9999,Number(label.textContent)+Number(year)));
  picker.querySelectorAll('[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',month===label.textContent+'-'+b.dataset.month));
 }
 if(value){
  month=value==='now'?ym(today()):label.textContent+'-'+value;
  opened.clear();filters={};render();ROOT.querySelector('.period summary')?.focus({preventScroll:true});
 }
});
document.addEventListener('keydown',e=>{
 const picker=ROOT.querySelector('.period[open]');
 if(picker&&e.key==='Escape'){picker.open=false;picker.querySelector('summary').focus()}
});
function bankName(name){const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const n=normalize(name);return BANKS.find(x=>x!=='Outro'&&n.includes(normalize(x)))||(n.startsWith('bb ')||n==='bb'?'Banco do Brasil':n.includes('rchlo')?'Riachuelo':'Instituição')}
function logo(name, context='card'){
const brand=bankName(name);
const localLogos={'Banco do Brasil':'assets/banco-do-brasil.webp','Riachuelo':'assets/riachuelo.webp'};
const remoteLogos={
'Itaú':'Itaú_Unibanco_logo_2023.svg',
'Caixa':'Caixa_Econômica_Federal_logo_2026.svg',
'Bradesco':'Banco_Bradesco_logo.svg',
'Nubank':'Nubank_logo_2021.svg',
'Santander':'Banco_Santander_Logotipo.svg',
'Inter':'Logo_do_banco_Inter_(2023).svg'
};
const source=localLogos[brand]||(remoteLogos[brand]?'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(remoteLogos[brand]):'');
return '<span class="v2-bank-logo'+(brand==='Riachuelo'?' v2-bank-logo--riachuelo':'')+(context==='account'?' v2-bank-logo--account':'')+'" aria-label="'+esc(brand)+'">'+
esc(brand==='Instituição'?'◇':brand.slice(0,2).toUpperCase())+
(source?'<img src="'+esc(source)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'</span>';
}
function palette(c){
const text=(c.name||'').toLowerCase();
if(/smiles platinum/.test(text))return 'smiles';
if(/nubank/.test(text))return 'purple';
if(/black|infinite/.test(text))return 'black';
if(/caixa/.test(text))return 'blue';
if(/itau|itaú/.test(text))return 'orange';
if(/riachuelo|renner/.test(text))return 'dark';
if(/santander/.test(text))return 'red';
if(/banco do brasil/.test(text))return 'gold';
return 'dark';
}
function normalizedHex(value){
const s=String(value||'').trim();
if(/^#[0-9a-f]{6}$/i.test(s))return s.toUpperCase();
if(/^#[0-9a-f]{3}$/i.test(s))return ('#'+[...s.slice(1)].map(x=>x+x).join('')).toUpperCase();
return '';
}
function suggestedColor(c){
return {smiles:'#B5BABE',gold:'#E4C329',orange:'#DE8230',purple:'#7840AC',blue:'#2E6299',red:'#AA3443',black:'#222222',dark:'#353535'}[palette(c)]||'#353535';
}
function cardInk(color){
const h=normalizedHex(color);
if(!h)return '#FFFFFF';
const s=h.slice(1),rgb=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255);
const lin=rgb.map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
return .2126*lin[0]+.7152*lin[1]+.0722*lin[2]>.179?'#222222':'#FFFFFF';
}
function plastic(c){
const chosen=normalizedHex(c.color),style=chosen?' style="background:'+chosen+';color:'+cardInk(chosen)+'"':'';
return '<div class="v2-plastic v2-plastic--'+palette(c)+'"'+style+'><div class="v2-plastic-head">'+logo(c.name)+'<span>'+esc(c.name||'Cartão')+'</span></div><div class="v2-plastic-num">'+(c.last4?'•••• •••• •••• '+esc(c.last4):'•••• •••• •••• ••••')+'</div><div class="v2-plastic-foot"><div><small>TITULAR</small><strong>'+esc(c.holder||'Não informado')+'</strong></div><b>'+esc(c.brand||'Cartão')+'</b></div></div>';
}
function fixedOccurrence(f,s){
if(!f.active)return null;
if(s<ym(f.start||s)||(f.end&&s>ym(f.end)))return null;
const interval=f.frequency==='Anual'?12:1;
const start=ym(f.start||s),a=start.split('-').map(Number),b=s.split('-').map(Number);
if((b[0]-a[0])*12+b[1]-a[1]<0||((b[0]-a[0])*12+b[1]-a[1])%interval!==0)return null;
if(f.termCount&&((b[0]-a[0])*12+b[1]-a[1])/interval+Number(f.currentInstallment||1)>Number(f.termCount))return null;
const paid=f.payments?.[s];
const paymentNumber=((b[0]-a[0])*12+b[1]-a[1])/interval+Number(f.currentInstallment||1);
const source={...f,...paid?.override};return {paymentNumber,id:f.id,description:source.name,amount:Number(paid?.amount??f.amount),date:paid?.dueDate||monthDate(s,Number(f.due)||1),category:source.category,paid:!!paid?.paid,realDate:paid?.date||'',method:source.method,source};
}
const fixedForMonth=s=>db.fixed.map(f=>fixedOccurrence(f,s)).filter(Boolean);
function monthly(){
const its=forMonth(month);
const inc=sum(its.filter(x=>x.type==='receita'&&x.status==='realizado'));
const nonCardExpenses=its.filter(x=>spent(x)&&!isCardTransaction(x));
const cashExpenses=nonCardExpenses.filter(x=>x.operationRole!=='custo_financeiro');
const out=sum(cashExpenses.filter(x=>x.status==='realizado'));
const plannedIncome=sum(its.filter(x=>x.type==='receita'));
const plannedOut=sum(cashExpenses);
const incomePending=sum(its.filter(x=>x.type==='receita'&&x.status!=='realizado'));
const variablePending=sum(cashExpenses.filter(x=>x.status!=='realizado'));
const fixed=fixedForMonth(month);
const fixedActual=fixed.filter(x=>x.paid).reduce((a,x)=>a+x.amount,0);
const fixedPending=fixed.filter(x=>!x.paid).reduce((a,x)=>a+x.amount,0);
const fixedPlan=fixedActual+fixedPending;
const cardDue=sum(cardBillItems(month));
const cardPaymentActual=sum(confirmedCardPaymentsForMonth(month));
const settledForBill=cardPayments().filter(p=>p.status==='pago'&&p.invoiceMonth===month).reduce((n,p)=>n+Number(p.amount||0),0);
const cardPending=Math.max(0,cardDue-settledForBill);
const internalCredit=sum(its.filter(x=>x.type==='transferencia'&&x.operationRole==='credito_conta'&&x.status==='realizado'));
const investmentFlows=its.filter(x=>x.type==='investimento');
const transferValue=x=>x.category==='Resgate'?-Number(x.amount||0):Number(x.amount||0);
const invActual=investmentFlows.filter(x=>x.status==='realizado').reduce((v,x)=>v+transferValue(x),0);
const invPlan=investmentFlows.reduce((v,x)=>v+transferValue(x),0);
const invPending=invPlan-invActual;
return {its,inc,out,cardDue,cardPending,cardPaymentActual,internalCredit,fixed,fixedActual,fixedPlan,fixedPending,plannedIncome,plannedOut,incomePending,variablePending,invActual,invPlan,invPending,
net:inc+internalCredit-out-cardPaymentActual-fixedActual-invActual,
projected:plannedIncome+internalCredit-plannedOut-cardPaymentActual-cardPending-fixedPlan-invPlan};
}
/* Visão única do mês: cada compromisso entra uma só vez, independentemente do estado.
   Compras no cartão são detalhadas na página Cartões; aqui aparece apenas
   a obrigação da fatura para não duplicar o total de saídas. */
function unifiedMonthlyEntries(s){
 const items=forMonth(s),records=[];
 for(const x of items){
  if(x.type==='receita'){
   records.push({id:x.id,kind:'income',title:x.origin||x.description||'Receita',detail:x.category||'Receita',date:x.date,
    amount:Number(x.amount||0),state:x.status==='realizado'?'paid':x.status==='confirmado'?'confirmed':'planned',action:'item'});
  }else if(spent(x)&&!isCardTransaction(x)&&x.operationRole!=='custo_financeiro'){
   records.push({id:x.id,kind:'expense',title:x.description||'Despesa',detail:x.category||'Despesa variável',date:x.date,
    amount:Number(x.amount||0),state:x.status==='realizado'?'paid':x.status==='confirmado'?'confirmed':'planned',action:'item'});
  }
 }
 for(const f of fixedForMonth(s)){
  const source=String(f.source.paymentSource||'');
  const linkedCard=source.startsWith('cartao:')?source.slice(7):null;
  // Uma despesa fixa já incluída na fatura não entra novamente no total.
  if(linkedCard&&cardBillItems(s,linkedCard).some(x=>x.fixedId===f.id||(!x.fixedId&&itemLabel(x)?.trim().toLowerCase()===f.description.trim().toLowerCase()&&Math.abs(x.amount-f.amount)<.005)))continue;
  records.push({id:f.id,kind:'expense',title:f.description,detail:'Despesa fixa · '+(f.category||'Outros'),date:f.date,
   amount:f.amount,state:f.paid?'paid':(f.source.payments?.[s]?.confirmed??(f.source.payments?.[s]?.amount!==undefined))?'confirmed':'planned',action:'fixed',term:f.source.termCount?f.paymentNumber+'/'+f.source.termCount:''});
 }
 for(const card of db.cards){
  const bill=cardBillItems(s,card.id);
  if(!bill.length)continue;
  const total=sum(bill);
  const paid=cardPayments().filter(p=>p.cardId===card.id&&p.invoiceMonth===s&&p.status==='pago').reduce((v,p)=>v+Number(p.amount||0),0);
  const fullyPaid=paid>=total-0.005;
  records.push({id:card.id,kind:'expense',title:'Fatura · '+(card.nickname||card.name),
   detail:'Cartão de crédito · '+bill.length+' lançamentos',date:monthDate(s,Number(card.due)||7),
   amount:total,state:fullyPaid?'paid':(bill.some(x=>x.invoiceSource||String(x.source||'').toLowerCase().includes('fatura')||x.status==='confirmado')||paid>0)?'confirmed':'planned',paid,action:'card'});
 }
 return records.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'pt-BR'));
}
function unifiedStateLabel(x){
 if(x.state==='paid')return 'Pago';
 if(x.state==='confirmed')return 'Confirmado';
 return 'Previsto';
}
function unifiedMonthlyRow(x){
 const status=unifiedStateLabel(x),kind=x.kind==='income'?'income':'expense';
 const detail=x.detail+(x.term?' · Parcela '+x.term:'')+' · '+x.date;
 const click=x.action==='invoice'?' data-action="openCardInvoice:'+esc(x.invoiceId)+'"':x.action==='item'?' data-edit-item="'+esc(x.id)+'"':x.action==='fixed'?' data-action="editFixedMonth:'+esc(x.id)+'"':x.action==='card'?' data-action="openCardInvoice:'+esc(x.id)+'"':'';
 return '<div class="v2-unified-row">'+
 '<span class="v2-forecast-sign v2-forecast-sign--'+kind+'">'+(kind==='income'?'+':'−')+'</span>'+
 '<div class="v2-item-main"><strong>'+esc(x.title)+'</strong><small>'+esc(detail)+'</small></div>'+
 '<div class="v2-unified-end"><b>'+CM(x.amount)+'</b><small class="v2-unified-state v2-unified-state--'+x.state+'">'+status+'</small></div>'+
 (click?'<button class="v2-unified-edit" type="button"'+click+' aria-label="Abrir '+esc(x.title)+'">›</button>':'')+
 '</div>'+(x.action==='card'?'<details class="inside"><summary>Ver e editar compras</summary>'+x.purchases.map(itemRow).join('')+'</details>':'');
}
let filters={};
const filterCount=()=>['state','src','cat','from','to'].filter(k=>filters[k]).length||'';
const incomeGroups=[['cesar','César Augusto'],['ana','Ana Cristina'],['other','Outras entradas']];
function incomeOwner(item){
 if(incomeGroups.some(([key])=>key===item?.incomeOwner))return item.incomeOwner;
 const origin=String(item?.origin||item?.description||'').trim();
 if(/^(CAPES|SEE[ -]?MG)\b/i.test(origin))return 'cesar';
 if(/^Unimed[ -]?BH\s+(I|II|1|2)\b/i.test(origin))return 'ana';
 return 'other';
}
function incomeRows(group){
 return incomeGroups.map(([key,label])=>{
  const rows=group.filter(x=>x.owner===key);
  if(!rows.length)return '';
  return '<div class="income-owner"><span>'+label+'</span><strong>'+CM(sum(rows))+'</strong></div>'+rows.map(unifiedMonthlyRow).join('');
 }).join('');
}
const expenseGroups=[
 ['home','Moradia'],['food','Alimentação'],['transport','Transporte'],
 ['cesar','Saúde e cuidados pessoais — César'],['ana','Saúde e cuidados pessoais — Ana'],
 ['digital','Telecomunicações e assinaturas'],['education','Educação e profissão'],
 ['finance','Empréstimos e obrigações financeiras'],['leisure','Compras pessoais e lazer'],['other','Outros gastos']
];
const foldExpense=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function classifyExpense(item){
 if(expenseGroups.some(([key])=>key===item.expenseGroup))return item.expenseGroup;
 const cat=foldExpense(item.category),name=foldExpense(item.name||item.description);
 const text=cat+' '+name;
 if(/\b(iptu|cemig|copasa|marcenaria|condominio|aluguel|moradia|apartamento|contas domesticas|energia eletrica|agua e esgoto|financiamento imobiliario)\b/.test(text))return 'home';
 if(/\b(ipva|licenciamento|transporte|combustivel|estacionamento|sem parar|bhbus|uber|pedagio|seguro veicular|seguro auto|tokio marine auto|manutencao veicular|gasolina)\b/.test(text))return 'transport';
 if(/\b(educacao|crf|anuidade conselho regional|anuidade profissional|faculdade|livros?|cursos?|material escolar)\b/.test(text))return 'education';
 if(/\b(emprestimos?|consignados?|tarifas? bancarias?|taxas financeiras|taxas caixa|juros|financiamentos?|iof|encargos|movimentacao interna)\b/.test(text))return 'finance';
 if(/\b(saude|farmacia|drogaria|beleza|cuidados pessoais|academia|salao|medicamentos?|unhas?|cabelo|sobrancelhas?|consultas?|exames?|barbearia)\b/.test(text)){
 const source=item.paymentSource||'';
 const card=db.cards.find(c=>c.id===item.cardId||source==='cartao:'+c.id);
 const account=db.accounts.find(a=>a.id===item.accountId||source==='conta:'+a.id);
 const person=foldExpense(item.beneficiary||item.person||item.holder||card?.holder||account?.holder);
 if(/\bcesar\b/.test(person))return 'cesar';
 if(/\bana\b/.test(person))return 'ana';
 return 'other';
 }
 if(/\b(assinaturas?|internet|telefonia|telecomunicacoes|claro|apple one|amazon prime|hbo max|netflix|spotify)\b/.test(text))return 'digital';
 if(/\b(supermercados?|alimentacao|restaurantes?|feira|hortifruti|padaria|lanchonetes?|acougue|ifood)\b/.test(text))return 'food';
 if(/\b(roupas|acessorios|lazer|entretenimento|viagens|compras diversas|vestuario|calcados|eletronicos|ferromodelismo|cinema)\b/.test(text))return 'leisure';
 return 'other';
}
function expenseField(item){
 return '<label class="v2-field">Grupo de saída<select name="expenseGroup">'+options([['','Automático'],...expenseGroups],item.expenseGroup||'')+'</select><small>Em saúde e cuidados, confira quem recebeu o serviço. A sugestão usa o titular se faltar o beneficiário.</small></label>';
}
const expandedExpenses=new Set();
function expenseRows(rows,total){
 return expenseGroups.map(([key,label])=>{
 const list=rows.filter(r=>r.group===key);
 if(!list.length)return '';
 const amount=sum(list),percent=total>0?(amount/total).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1}):'—';
 const open=expandedExpenses.has(key)||filters.q||filters.cat||filters.src||filters.state||filters.from||filters.to;
 return '<details class="expense-set" data-group="'+key+'" '+(open?'open':'')+'><summary><span>'+label+'</span><small title="Participação nas saídas do mês">'+percent+'</small><b>'+CM(amount)+'</b></summary>'+list.map(unifiedMonthlyRow).join('')+'</details>';
 }).join('');
}
document.addEventListener('toggle',e=>{
 const el=e.target;if(!el.matches?.('.expense-set')||!el.isConnected||Object.values(filters).some(Boolean))return;
 if(el.open)expandedExpenses.add(el.dataset.group);else expandedExpenses.delete(el.dataset.group);
},true);
function expenseItems(row,period=month){
 if(row.action!=='card')return [enrich(row,period)];
 const card=db.cards.find(c=>c.id===row.id);
 return cardBillItems(period,row.id).map(item=>({
  id:item.id,kind:'expense',title:itemLabel(item),category:item.category,group:classifyExpense(item),
  date:row.date,term:item.installmentNo?item.installmentNo+'/'+item.installmentCount:'',
  detail:[item.category||'Outros','Crédito',card.nickname||card.name].join(' · '),
  source:'cartao:'+row.id,amount:Number(item.amount||0),state:row.state,purchases:[],
  action:item.type==='transferencia'?'invoice':'item',invoiceId:row.id
 }));
}
function enrich(x,period=month){
 const item=x.action==='card'?null:x.action==='fixed'?fixedOccurrence(db.fixed.find(f=>f.id===x.id),period).source:db.items.find(i=>i.id===x.id);
 const purchases=x.action==='card'?cardBillItems(period,x.id):[];
 const source=x.action==='card'?'cartao:'+x.id:item?.paymentSource||(item?.accountId?'conta:'+item.accountId:'');
 return {...x,group:x.kind==='expense'?classifyExpense(item||{}):null,owner:x.kind==='income'?incomeOwner(item):null,purchases,source,category:item?.category,detail:[x.detail,item?.payment||item?.method,db.accounts.find(a=>'conta:'+a.id===source)?.bank].filter(Boolean).join(' · ')};
}
const sources=()=>[...db.accounts.map(a=>['conta:'+a.id,a.bank+' · '+(a.holder||'')]),...db.cards.map(a=>['cartao:'+a.id,a.nickname||a.name])];
const options=(arr,val)=>arr.map(([k,v])=>'<option value="'+esc(k)+'" '+(val===k?'selected':'')+'>'+esc(v)+'</option>').join('');
function filtered(records){
 const f=filters,q=(f.q||'').toLocaleLowerCase();
 const matches=(title,cat)=>(!f.cat||cat===f.cat)&&String(title).toLocaleLowerCase().includes(q);
 return records.flatMap(x=>{
 if(f.state&&x.state!==f.state||f.src&&x.source!==f.src||f.from&&x.date<f.from||f.to&&x.date>f.to)return [];
 if(matches(x.title,x.category))return [x];
 const purchases=x.purchases.filter(i=>matches(itemLabel(i),i.category));
 return purchases.length?[{...x,purchases,detail:'Fatura completa · '+purchases.length+' correspondência(s)'}]:[];
 }).sort((a,b)=>f.order==='high'?b.amount-a.amount:f.order==='low'?a.amount-b.amount:f.order==='recent'?b.date.localeCompare(a.date):a.date.localeCompare(b.date));
}
function unifiedMonthPanel(){
 const records=unifiedMonthlyEntries(month).flatMap(row=>expenseItems(row,month));
 const incoming=records.filter(x=>x.kind==='income'),outgoing=records.filter(x=>x.kind==='expense');
 const total=arr=>arr.reduce((v,x)=>v+Number(x.amount||0),0);
 const incomeTotal=total(incoming),expenseTotal=total(outgoing),balance=incomeTotal-expenseTotal;
 const renderGroup=(name,kind,group)=>
 '<section class="v2-forecast-column v2-forecast-column--'+kind+'" aria-label="'+name+' do mês">'+
 '<div class="v2-forecast-column-header"><div><h4>'+name+'</h4><small>'+group.length+' '+(group.length===1?'lançamento':'lançamentos')+'</small></div><strong>'+CM(total(group))+'</strong></div>'+
 (group.length?(kind==='income'?incomeRows(group):expenseRows(group,expenseTotal)):'<p class="v2-empty">Nenhum lançamento neste mês.</p>')+
 '</section>';
 const visible=filtered(records);
 const pick=(key,title,arr)=>'<select aria-label="'+({src:'Conta ou cartão',cat:'Categoria',state:'Situação',order:'Ordenar por'}[key]||title)+'" name="'+key+'">'+options([['',title],...arr],filters[key])+'</select>';
 const cats=[...new Set(records.flatMap(x=>[x.category,...x.purchases.map(i=>i.category)]).filter(Boolean))].sort();
 const fixedSets=new Map();
 const fixedPaid=db.fixed.reduce((a,f)=>a+Object.entries(f.payments||{}).reduce((v,[m,p])=>{
 if(!p?.paid||ym(p.date||m)!==month)return v;
 const occ=fixedOccurrence(f,m);if(!occ)return v;
 if(!fixedSets.has(m))fixedSets.set(m,new Set(unifiedMonthlyEntries(m).filter(x=>x.action==='fixed').map(x=>x.id)));return v+(fixedSets.get(m).has(f.id)?occ.amount:0);
 },0),0);
 const paid=db.items.filter(x=>x.status==='realizado'&&!isCardTransaction(x)&&ym(x.paidAt||x.date)===month&&x.operationRole!=='custo_financeiro').reduce((n,x)=>n+(x.type==='receita'?1:spent(x)?-1:0)*Number(x.amount||0),0)-fixedPaid-sum(confirmedCardPaymentsForMonth(month));
 return '<div class="v2-overview"><div class="v2-hero"><small>Saldo projetado do mês</small><strong>'+CM(balance)+'</strong></div>'+
 [['Saldo realizado',CM(paid)],['Entradas',CM(incomeTotal)],['Saídas',CM(expenseTotal)]].map(([k,v])=>'<div class="v2-kpi"><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+
 `<section class="v2-forecast v2-panel"><div id="filters">
 <div class="tools">
 <label class="lookup"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" name="q" aria-label="Pesquisar" placeholder="Buscar movimentação" value="${esc(filters.q)}"></label>
 ${pick('order','Data crescente',[['recent','Mais recentes'],['high','Maior valor'],['low','Menor valor']])}
 <button type="button" aria-controls="refine" aria-expanded="false" data-action="refine"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg>Filtros<span aria-live="polite">${filterCount()}</span></button>
 <button type="button" data-action="clear">Limpar</button></div>
 <div id="refine" hidden>
 <label>Situação${pick('state','Todas',[['planned','Previsto'],['confirmed','Confirmado'],['paid','Pago']])}</label>
 <label>Conta ou cartão${pick('src','Todos',sources())}</label>
 <label>Categoria${pick('cat','Todas',cats.map(c=>[c,c]))}</label>
 ${['from','to'].map((k,i)=>'<label>'+(i?'Até':'De')+'<input type="date" name="'+k+'" value="'+esc(filters[k])+'"></label>').join('')}
 </div></div><div class="v2-forecast-columns">`+
 renderGroup('Entradas','income',visible.filter(x=>x.kind==='income'))+renderGroup('Saídas','expense',visible.filter(x=>x.kind==='expense'))+'</div></section>';
}
function sixMonthTrend(){
 const months=Array.from({length:6},(_,i)=>addMonth(month,i-5));
 const values=months.map(m=>{
  const totals={income:0};
  for(const r of unifiedMonthlyEntries(m)){
   if(r.kind==='income')totals.income+=Math.round(r.amount*100);
   else for(const x of expenseItems(r,m))totals[x.group]=(totals[x.group]||0)+Math.round(x.amount*100);
  }
  return totals;
 });
 const top=expenseGroups.map(([key,label])=>[key,label,values.reduce((a,v)=>a+(v[key]||0),0)])
  .filter(x=>x[2]>0).sort((a,b)=>b[2]-a[2]).slice(0,3);
 const colors=['#14755e','#bc522b','#4064b0','#9262a5'];
 const series=[['income','Entradas'],...top].map(([key,label],i)=>({label,color:colors[i],data:values.map(v=>(v[key]||0)/100)}));
 const all=series.flatMap(s=>s.data),min=Math.min(0,...all),max=Math.max(0,...all);
 const start='<section class="v2-panel trend"><h2>Entradas e principais gastos</h2><p class="v2-sub">'+monthTitle(months[0])+' a '+monthTitle(month)+' · Valores em R$</p>';
 if(max===min)return start+'<p class="v2-empty">Sem movimentações nos últimos seis meses.</p></section>';
 const raw=(max-min)/4,base=10**Math.floor(Math.log10(raw)),step=[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*base>=raw)*base;
 const low=Math.floor(min/step),high=Math.ceil(max/step);
 const y=v=>100*(high-v/step)/(high-low),x=i=>100*(i+.5)/6;
 const fmt=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:2});
 const ticks=Array.from({length:high-low+1},(_,i)=>`<div class="trend-rule" style="top:${100*i/(high-low)}%"><span>${fmt.format((high-i)*step)}</span></div>`).join('');
 const lines=series.map(s=>`<svg width="100%" height="100%" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible"><polyline points="${s.data.map((v,i)=>x(i)+','+y(v)).join(' ')}" stroke="${s.color}" stroke-width="2.5" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${s.data.map((v,i)=>`<circle cx="${x(i)}%" cy="${y(v)}%" r="4" fill="${s.color}" stroke="white" stroke-width="1.5"/>`).join('')}</svg>`).join('');
 return start+`<div class="trend-plot">${ticks}${lines}<div class="trend-points">${months.map((m,i)=>`<button type="button" data-point="${i}" aria-pressed="${i===5}" aria-label="${monthTitle(m)}"><span>${shortMonths[Number(m.slice(5))-1]}</span></button>`).join('')}</div></div>
 <div class="trend-readout" aria-live="polite">${months.map((m,i)=>`<div ${i===5?'':'hidden'}><strong>${monthTitle(m)}</strong><div class="trend-values">${series.map(s=>`<div style="--series:${s.color}"><span>${s.label}</span><b>${CM(s.data[i])}</b></div>`).join('')}</div></div>`).join('')}</div>
 <p class="v2-sub">Até três grupos com maior gasto acumulado. Inclui previstos, confirmados e pagos. Selecione um mês para ver os valores.</p></section>`;
}
function selectTrendMonth(e){
 const point=e.target.closest?.('[data-point]');
 if(!point||point.getAttribute('aria-pressed')==='true')return;
 const panel=point.closest('.trend');
 panel.querySelectorAll('[data-point]').forEach(b=>b.setAttribute('aria-pressed',String(b===point)));
 panel.querySelectorAll('.trend-readout>div').forEach((el,i)=>el.hidden=i!==Number(point.dataset.point));
}
for(const event of ['pointerover','focusin','click'])document.addEventListener(event,selectTrendMonth);
function home(){
 const cats={};
 db.items.filter(x=>spent(x)&&purchaseMonth(x)===month).forEach(x=>{const k=x.category||'Outros';cats[k]=(cats[k]||0)+Number(x.amount||0)});
 return banner('Movimentações','Entradas, saídas e faturas')+monthBar()+unifiedMonthPanel()+sixMonthTrend()+fixedPage()+
 '<details class="v2-panel"><summary>Projeção dos próximos seis meses</summary>'+Array.from({length:6},(_,i)=>{const m=addMonth(month,i+1);return '<div class="v2-metric">'+monthTitle(m)+'<b>'+CM(unifiedMonthlyEntries(m).reduce((a,x)=>a+(x.kind==='income'?1:-1)*x.amount,0))+'</b></div>'}).join('')+'</details>'+
 '<details class="v2-panel"><summary>Consumo por categoria</summary>'+Object.entries(cats).map(([k,v])=>'<div class="v2-metric">'+esc(k)+'<b>'+CM(v)+'</b></div>').join('')+'</details>';
}
function itemLabel(x){return x.type==='receita'?(x.origin||x.description):(x.description||'Sem descrição')}
function itemRow(x){
const card=db.cards.find(c=>c.id===x.cardId),method=x.payment||x.method||(x.type==='cartao'?'Crédito':'');
const desc=itemLabel(x)+(x.installmentNo?' · '+x.installmentNo+'/'+x.installmentCount:'');
return '<div class="v2-item"><div class="v2-item-main"><strong>'+esc(desc)+'</strong><small>'+esc(x.category||'Outros')+' · '+esc(x.date)+' · '+esc(method)+(card?' · '+esc(card.nickname||card.name):'')+'</small></div><b class="'+(x.type==='receita'?'v2-positive':'')+'">'+(x.type==='receita'?'+ ':'− ')+CM(x.amount)+'</b><button class="v2-icon" data-edit-item="'+esc(x.id)+'" aria-label="Editar lançamento">✎</button></div>';
}
function creditFirstMonth(date,card){
const buy=ym(date),closing=Number(card?.closing)||10,day=Number(String(date).slice(8));
const closeMonth=day>closing?addMonth(buy,1):buy;
const due=Number(card?.due)||15;
return due<=closing?addMonth(closeMonth,1):closeMonth;
}
let draft=null,single=false,back='movimentos';
function startEdit(id,copy=false,all=false){
 const x=db.items.find(i=>i.id===id);if(!x)return;
 if(page!=='novo')back=page;
 draft={...x};editItem=copy?null:id;
 single=!!x.installmentGroup&&!all;
 mode=x.type==='receita'?'receita':x.type==='investimento'?'investimento':'despesa';
 formPayment=isCardTransaction(x)?'Crédito':x.payment||'Pix';
 creditType=!single&&Number(x.installmentCount)>1?'parcelado':'avista';
 installmentCountChoice=creditType==='parcelado'?Number(x.installmentCount):2;
 if(single){draft.installmentGroup=null;draft.installmentCount=null}
 if(all){
 const series=db.items.filter(i=>i.installmentGroup===x.installmentGroup).sort((a,b)=>a.installmentNo-b.installmentNo);
 draft.firstTrackedMonth=cardBillingMonth(series[0]);draft.firstTrackedInstallment=series[0].installmentNo||1;
 }
 go('novo');
}
function newForm(){
const x=draft||{};
const isExpense=mode==='despesa',isIncome=mode==='receita';
const cardOptions=db.cards.map(c=>[c.id,c.nickname||c.name]);
const accountOptions=db.accounts.map(c=>[c.id,c.bank+' · '+(c.holder||'Titular não informado')+' · '+c.type]);
const payment=formPayment;
const paymentFields=isIncome?'<label class="v2-field">Titular da receita<select name="incomeOwner">'+options([['','Automático pela origem'],...incomeGroups],x.incomeOwner||'')+'</select><small>CAPES e SEE-MG · César Augusto. Unimed BH I e II · Ana Cristina.</small></label><label class="v2-field">Conta de destino<select name="accountId">'+options([['','Sem conta'],...accountOptions],x.accountId)+'</select></label>':isExpense?
 select('Pagamento','payment',[...new Set(['Crédito','Débito','Pix','Dinheiro','Boleto','Transferência',payment].filter(Boolean))],payment)+
 (payment==='Crédito'?'<div class="v2-field"><label>Cartão</label><select name="cardId" required>'+cardOptions.map(v=>'<option value="'+esc(v[0])+'" '+(x.cardId===v[0]?'selected':'')+'>'+esc(v[1])+'</option>').join('')+'</select>'+(cardOptions.length?'':'<small>Cadastre um cartão em Configurações.</small>')+'</div>'+
 (single?'':select('Tipo de compra','creditType',['À vista','Parcelado'],creditType==='parcelado'?'Parcelado':'À vista'))+
 (creditType==='parcelado'?
 select('Quantidade total de parcelas','installments',Array.from({length:23},(_,i)=>String(i+2)),String(installmentCountChoice))+
 select('Parcela inicial (primeira a registrar)','firstInstallment',Array.from({length:installmentCountChoice},(_,i)=>String(i+1)),String(x.firstTrackedInstallment||1))+
 '<label class="v2-field">Mês da parcela inicial<input type="month" name="firstInstallmentMonth" value="'+esc(x.firstTrackedMonth||month)+'" required></label>'+
 '<p class="v2-help">Para um parcelamento já em andamento, selecione a parcela atual (ex.: 4 de 10) e seu mês de vencimento. O sistema não lançará as parcelas anteriores.</p>'
 :''):'')+
 (['Pix','Débito','Boleto','Transferência'].includes(payment)?'<label class="v2-field">Conta<select name="accountId" required>'+accountOptions.map(v=>'<option value="'+esc(v[0])+'" '+(x.accountId===v[0]?'selected':'')+'>'+esc(v[1])+'</option>').join('')+'</select>'+(accountOptions.length?'':'<small>Cadastre uma conta em Configurações.</small>')+'</label>':''):'';
const categories=[...(isIncome?INCOME_CATS:isExpense?EXPENSE_CATS:['Aplicação','Resgate','Rendimento'])];if(x.category&&!categories.includes(x.category)&&mode===(x.type==='cartao'?'despesa':x.type))categories.unshift(x.category);
const descriptionLabel=isIncome?'Origem':isExpense?'Estabelecimento / Serviço':'Investimento / Instituição';
return banner(editItem?'Editar lançamento':'Novo lançamento','Registre suas movimentações financeiras')+
'<div class="v2-buttons"><button class="v2-secondary" data-action="cancelEdit">Voltar</button>'+(editItem?'<button class="v2-secondary" data-action="copyItem">Duplicar</button>':'')+(editItem&&db.items.find(i=>i.id===editItem)?.installmentGroup?'<button class="v2-secondary" data-action="scope">'+(single?'Editar todas as parcelas':'Editar só esta parcela')+'</button>':'')+'</div>'+
 (single?'<p>Somente esta parcela</p>':x.installmentGroup?'<p>Compra inteira · as parcelas serão recalculadas</p>':'')+
'<div class="v2-segments">'+[['despesa','Despesa'],['receita','Receita'],['investimento','Investimento']].map(v=>'<button class="'+(mode===v[0]?'selected':'')+'" data-mode="'+v[0]+'">'+v[1]+'</button>').join('')+'</div>'+
'<form id="v2-entry" class="v2-panel v2-form">'+paymentFields+
field('Valor total (R$)','amount',x.installmentGroup&&x.installmentCount?(x.purchaseTotal??db.items.filter(i=>i.installmentGroup===x.installmentGroup).reduce((v,i)=>v+Number(i.amount),0)):x.amount??'','number','min="0.01" step="0.01" required')+
field(descriptionLabel,'description',x.origin||x.description||'','text','required maxlength="100"')+
select('Categoria','category',categories,categories.includes(x.category)?x.category:categories[0])+(isExpense?expenseField(x):'')+
'<div class="v2-two">'+field('Data','date',x.purchaseDate||x.date||(month===ym(today())?today():month+'-01'),'date','required')+'<label class="v2-field">Situação<select name="status">'+[['previsto','Previsto'],['confirmado','Confirmado'],['realizado','Pago']].map(([value,label])=>'<option value="'+value+'" '+((x.status||(isExpense&&payment==='Crédito'?'previsto':'realizado'))===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+'</div>'+
field('Data de pagamento ou recebimento','paidAt',x.paidAt||'','date')+
(creditType==='parcelado'&&payment==='Crédito'?'':field('Competência (vazio para calcular pela data)','competence',x.competence||(x.cardId?cardBillingMonth(x):''),'month'))+
'<label class="v2-field">Observações<textarea name="notes">'+esc(x.notes||'')+'</textarea></label>'+
'<div class="v2-buttons"><button type="submit" class="v2-primary">Salvar lançamento</button>'+(editItem?'<button type="button" class="v2-secondary v2-danger" data-action="deleteItem">Excluir</button>':'')+'</div>'+
(isExpense&&payment==='Crédito'?'<p class="v2-help">Compras parceladas são lançadas nas faturas mensais correspondentes. O valor total é dividido sem duplicar despesas.</p>':'')+
'</form>';
}
function cardInfo(c){
const name=c.nickname||c.name,pl=plastic(c);
return '<article class="v2-panel v2-card-row"><div class="v2-order"><button data-card-move="'+esc(c.id)+'" data-dir="-1" aria-label="Mover para cima">↑</button><button data-card-move="'+esc(c.id)+'" data-dir="1" aria-label="Mover para baixo">↓</button></div>'+
'<div class="v2-card-flex">'+pl+'<div class="v2-card-meta">'+(c.primary?pill('Principal'):'')+
'<p><b>Fechamento:</b> dia '+esc(c.closing)+'</p><p><b>Vencimento:</b> dia '+esc(c.due)+'</p>'+
'<div class="v2-buttons">'+action('Editar','editCard:'+c.id,true)+action('Excluir','removeCard:'+c.id,true)+(!c.primary?action('Tornar principal','primary:'+c.id,true):'')+'</div></div></div></article>';
}
function cardsManagement(){
const ordered=db.cards.slice().sort((a,b)=>Number(!!b.primary)-Number(!!a.primary));
return '<div class="v2-panel"><div class="v2-panel-top"><h2>Cartões cadastrados</h2>'+pill(db.cards.length+' '+(db.cards.length===1?'cartão cadastrado':'cartões cadastrados'))+'</div>'+
'<div class="v2-toolbar">'+action('＋ Adicionar cartão','newCard')+'</div>'+
(ordered.map(cardInfo).join('')||'<p class="v2-empty">Nenhum cartão cadastrado.</p>')+'</div>';
}
const opened=new Set();function cardPurchases(){
const list=cardBillItems(month);
return banner('Cartões','Compras, parcelas e faturas')+monthBar()+
db.cards.map(card=>{
const purchases=list.filter(x=>x.cardId===card.id);
const paymentRecord=cardPayments().find(p=>p.cardId===card.id&&p.invoiceMonth===month&&p.status==='pago');
const nubankStatement=card.id==='nubank-ana'?(db.settings?.nubankStatements2026||[]).find(x=>x.month===month):null;
const nubankDetails=card.id!=='nubank-ana'?'':(
 nubankStatement?
 '<div class="v2-invoice-proof"><div class="v2-invoice-proof-title"><strong>Conciliação da fatura Nubank</strong><span>'+esc(nubankStatement.status==='quitada'?'Pagamento confirmado':nubankStatement.status==='pagamento_parcial'?'Pagamento parcial':'Pagamento não confirmado')+'</span></div>'+
 '<div class="v2-invoice-proof-grid"><div><small>Total oficial da fatura</small><b>'+CM(nubankStatement.amount)+'</b></div>'+
 '<div><small>Gastos reconhecidos no mês</small><b>'+CM(nubankStatement.recognizedExpenses)+'</b></div>'+
 '<div><small>Pagamento comprovado</small><b>'+(nubankStatement.paid===null?'Não informado':CM(nubankStatement.paid))+'</b></div>'+
 (nubankStatement.carriedDebt?'<div><small>Saldo anterior transportado (sem duplicação)</small><b>'+CM(nubankStatement.carriedDebt)+'</b></div>':'')+
 '</div><p>Valor da fatura e pagamentos são acompanhados separadamente. O status de cada compra não significa que a fatura foi quitada.</p></div>'
 :month==='2026-05'?
 '<div class="v2-invoice-proof"><div class="v2-invoice-proof-title"><strong>Nubank · Maio de 2026</strong><span>Conferência pendente</span></div><p>Valor de R$ 680,92 informado na planilha GASTOS. A fatura PDF não foi fornecida; compras e pagamento ainda não foram verificados.</p></div>'
 :'');
return '<section class="v2-panel invoice"><button aria-expanded="'+opened.has(card.id)+'" data-action="toggle:'+esc(card.id)+'" class="v2-panel-top"><h2>'+esc(card.nickname||card.name)+'</h2>'+pill(CM(sum(purchases)))+'</button>'+
'<div class="v2-statement"><p class="v2-sub">Fatura de '+monthTitle(month)+' · Vencimento dia '+esc(card.due)+' · '+(paymentRecord?'Pagamento registrado: '+CM(paymentRecord.amount)+' em '+esc(paymentRecord.paidAt):'Pagamento não confirmado')+'</p>'+(purchases.length||paymentRecord?'<button type="button" class="v2-secondary" data-action="payCard:'+esc(card.id)+'">'+(paymentRecord?'Rever pagamento':'Pagar fatura')+'</button>':'')+'</div>'+(opened.has(card.id)?nubankDetails+
(purchases.length?purchases.map(itemRow).join(''):'<p class="v2-empty">Sem compras nessa fatura.</p>'):'')+'</section>'
}).join('')+
(!db.cards.length?'<div class="v2-panel v2-empty">Cadastre cartões em Configurações para acompanhar compras.</div>':'');
}
function portfolioAt(s){
return db.investments.reduce((total,x)=>{
const keys=Object.keys(x.snapshots||{}).filter(k=>k<=s).sort(),last=keys.at(-1);
return total+Number(last?x.snapshots[last].balance:x.initial||0);
},0);
}
function investmentTotals(){return {total:portfolioAt(month)}}
function investmentChart(){
if(!db.investments.length)return '';
const months=Array.from({length:6},(_,i)=>addMonth(month,i-5));
const values=months.map(portfolioAt),max=Math.max(1,...values);
return '<section class="v2-panel"><h2>Evolução patrimonial · últimos 6 meses</h2>'+
'<div class="v2-chart">'+months.map((s,i)=>'<div class="v2-chart-column"><div class="v2-chart-track" title="'+monthTitle(s)+': '+CM(values[i])+'"><span style="height:'+Math.max(2,Math.round(values[i]/max*100))+'%"></span></div><small>'+esc(s.slice(5))+'/'+esc(s.slice(2,4))+'</small></div>').join('')+'</div>'+
'<p class="v2-help">Saldos informados manualmente; períodos sem atualização mantêm o último saldo registrado.</p></section>';
}
function investmentsPage(){
const total=investmentTotals().total;
const monthlyYield=db.investments.reduce((a,x)=>{
const current=x.snapshots?.[month];if(!current)return a;
const older=Object.keys(x.snapshots||{}).filter(k=>k<month).sort().at(-1);
const before=older?Number(x.snapshots[older].balance):Number(x.initial||0);
return a+Number(current.balance)-before-Number(current.contribution||0)+Number(current.withdrawal||0);
},0);
return banner('Investimentos','Carteira e rendimento mensal')+monthBar()+
'<div class="v2-overview"><div class="v2-kpi"><small>Patrimônio registrado</small><strong>'+CM(total)+'</strong></div>'+
'<div class="v2-kpi"><small>Aplicações</small><strong>'+db.investments.length+'</strong></div><div class="v2-kpi"><small>Rendimento do mês</small><strong>'+CM(monthlyYield)+'</strong></div></div>'+investmentChart()+
'<div class="v2-toolbar">'+action('＋ Adicionar investimento','newInvestment')+'</div>'+
(db.investments.length?db.investments.map(x=>{
const keys=Object.keys(x.snapshots||{}).sort(),current=x.snapshots?.[month],previous=keys.filter(k=>k<month).at(-1),prev=previous?Number(x.snapshots[previous].balance):Number(x.initial||0);
const balance=current?Number(current.balance):prev,contribution=Number(current?.contribution||0),withdrawal=Number(current?.withdrawal||0);
const yieldValue=current?balance-prev-contribution+withdrawal:null;
return '<div class="v2-panel"><div class="v2-panel-top"><h2>'+esc(x.name)+'</h2>'+pill(esc(x.kind||'Investimento'))+'</div>'+
'<div class="v2-metric"><span>Instituição</span><b>'+esc(x.bank||'Não informada')+'</b></div>'+
'<div class="v2-metric"><span>Saldo registrado</span><b>'+CM(balance)+'</b></div>'+
'<div class="v2-metric"><span>Rendimento do mês</span><b>'+(yieldValue===null?'Aguardando atualização':CM(yieldValue))+'</b></div>'+
'<div class="v2-metric"><span>Rentabilidade estimada</span><b>'+(yieldValue===null||prev+contribution===0?'—':((yieldValue/(prev+contribution))*100).toFixed(2).replace('.',',')+'%')+'</b></div>'+
'<div class="v2-buttons">'+action('Atualizar mês','updateInvestment:'+x.id,true)+action('Editar','editInvestment:'+x.id,true)+action('Excluir','removeInvestment:'+x.id,true)+'</div></div>'
}).join(''):'<div class="v2-panel v2-empty">Cadastre um investimento para acompanhar os rendimentos.</div>')+
'<p class="v2-help">Rentabilidade calculada por saldo final − saldo anterior − aportes + resgates; percentual indicativo, não equivale à TIR quando há fluxos durante o mês.</p>';
}
function fixedPage(){
return '<div class="v2-toolbar">'+action('＋ Despesa fixa','newFixed',true)+'</div>'+
'<details class="v2-panel v2-collapsible"><summary><span>Despesas fixas</span><span class="v2-collapse-meta">'+db.fixed.length+' '+(db.fixed.length===1?'despesa':'despesas')+' <span aria-hidden="true" class="v2-collapse-arrow">⌄</span></span></summary><div class="v2-collapsible-body">'+(db.fixed.length?db.fixed.map(x=>'<div class="v2-item"><div class="v2-item-main"><strong>'+esc(x.name)+'</strong><small>'+esc(x.category)+' · '+(x.active?'Ativa':'Suspensa')+'</small></div><b>'+CM(x.amount)+'</b><button data-action="editFixed:'+x.id+'" class="v2-secondary">Editar</button></div>').join(''):'<p class="v2-empty">Nenhuma despesa fixa cadastrada.</p>')+'</div></details>'+
'<details class="v2-panel"><summary>Orçamento mensal · '+(db.budgets[month]!=null?CM(db.budgets[month]):'Definir meta')+'</summary>'+
'<div class="v2-panel"><h2>Meta mensal</h2><form id="v2-budget">'+field('Limite de despesas (R$)','amount',db.budgets[month]??'','number','min="0" step="0.01" required')+'<button class="v2-primary">Salvar orçamento</button></form><p class="v2-help">A meta e a projeção são atualizadas com suas despesas variáveis e compromissos fixos.</p></div></details>';
}
function settings(){
return banner('Configurações','Contas, cartões e preferências')+
(TEMP_LOCAL?'<div class="v2-local-inline">Modo local temporário: suas alterações não estão na nuvem. Guarde uma cópia em <strong>Exportar backup JSON</strong>.</div>':'')+
'<div class="v2-segments v2-settings-tabs">'+[['cartoes','Cartões'],['contas','Contas'],['familia','Família'],['dados','Dados']].map(a=>'<button class="'+(section===a[0]?'selected':'')+'" data-section="'+a[0]+'">'+a[1]+'</button>').join('')+'</div>'+
(section==='cartoes'?cardsManagement():section==='contas'?'<div class="v2-toolbar">'+action('＋ Adicionar conta','newAccount')+'</div>'+
'<div class="v2-panel"><h2>Contas bancárias</h2>'+
(db.accounts.map(x=>'<div class="v2-item">'+logo(x.bank,'account')+'<div class="v2-item-main"><strong>'+esc(x.bank)+'</strong><small>'+esc(x.holder||'Titular não informado')+' · '+esc(x.type)+'</small></div>'+
'<button class="v2-secondary" data-action="editAccount:'+x.id+'">Editar</button><button class="v2-secondary v2-danger" data-action="removeAccount:'+x.id+'">Excluir</button></div>').join('')||'<p class="v2-empty">Nenhuma conta cadastrada.</p>')+'</div>':
section==='familia'?'<div id="v2-family-panel">'+(window.VETRA_CLOUD?.settingsHTML?.()||'<div class="v2-panel">Acesse com sua conta para criar e compartilhar o orçamento familiar.</div>')+'</div>':
'<div class="v2-panel"><h2>Relatório detalhado de despesas</h2><p class="v2-help">Analise despesas por tipo, categoria, mês, cartão e lançamento. As despesas fixas entram uma vez por competência, com o valor efetivo ou previsto. Receitas e transferências ficam fora deste relatório.</p>'+'<div class="v2-report-filters"><label class="v2-field">Mês inicial<input type="month" id="v2-report-start" value="'+esc(month.slice(0,4)+'-01')+'"></label><label class="v2-field">Mês final<input type="month" id="v2-report-end" value="'+esc(month.slice(0,4)+'-12')+'"></label></div>'+'<div class="v2-buttons">'+action('Baixar relatório CSV','expenseReportCSV')+action('Baixar relatório para PDF','expenseReportHTML',true)+'</div>'+'<p class="v2-help">CSV compatível com Excel (separador ponto e vírgula). Para PDF, abra o arquivo HTML baixado e escolha Imprimir → Salvar como PDF. Valores de faturas não são adicionados novamente quando suas compras já estão discriminadas.</p></div>'+'<div class="v2-panel"><h2>Seus dados</h2><div class="v2-buttons">'+action('Exportar backup JSON','backup',true)+action('Exportar CSV','csv',true)+'</div><p class="v2-help">Backups são importantes antes de grandes alterações.</p></div>')+
'';
}
function modal(title,content){
const e=document.getElementById('v2-modal');e.innerHTML='<div class="v2-modal-dialog"><div class="v2-modal-head"><h2>'+esc(title)+'</h2><button data-action="closeModal" aria-label="Fechar">×</button></div>'+content+'</div>';e.hidden=false;
}
function closeModal(){document.getElementById('v2-modal').hidden=true;editCard=editAccount=editFixed=editInvestment=null}
function openCard(id){
const card=db.cards.find(x=>x.id===id)||{};editCard=id||null;
const base=normalizedHex(card.color)||suggestedColor(card),custom=normalizedHex(card.color);
modal(id?'Editar cartão':'Adicionar cartão','<form id="v2-card-form">'+
field('Nome do cartão','name',card.name||'','text','required maxlength="80"')+
field('Titular','holder',card.holder||'','text','maxlength="80"')+
field('Apelido','nickname',card.nickname||'','text','maxlength="32"')+
select('Bandeira','brand',BRANDS,card.brand||'Visa')+
field('Últimos quatro dígitos (opcional)','last4',card.last4||'','text','pattern="[0-9]{4}" maxlength="4" inputmode="numeric"')+
'<div class="v2-two">'+field('Dia de fechamento','closing',card.closing||5,'number','min="1" max="31" required')+
field('Dia de vencimento','due',card.due||12,'number','min="1" max="31" required')+'</div>'+
'<div class="v2-card-color-section"><label class="v2-field-label" for="v2-card-color-picker">Cor do cartão</label>'+
'<div class="v2-color-controls"><input type="color" id="v2-card-color-picker" name="colorPicker" value="'+base+'" aria-label="Selecionar cor RGB do cartão">'+
'<label class="v2-field v2-color-hex">Código hexadecimal<input type="text" id="v2-card-color-hex" name="colorHex" value="'+base+'" maxlength="7" pattern="#[0-9a-fA-F]{6}" spellcheck="false" autocomplete="off" inputmode="text"></label>'+
'<button type="button" class="v2-secondary" data-action="resetCardColor">Cor original</button></div>'+
'<input type="hidden" id="v2-card-color-custom" name="colorCustom" value="'+custom+'">'+
'<p class="v2-help">Escolha uma cor na roda RGB ou informe o código hexadecimal. A miniatura será atualizada em tempo real.</p>'+
'<div id="v2-card-preview" class="v2-card-preview">'+plastic(card)+'</div></div>'+
'<label class="v2-check"><input type="checkbox" name="primary" '+(card.primary?'checked':'')+'> Cartão principal</label>'+
'<p class="v2-help">Informe somente os quatro últimos dígitos do cartão. Não cadastre CVV ou número completo.</p>'+
'<button class="v2-primary">Salvar cartão</button></form>');
}
function updateCardPreview(){
const form=document.getElementById('v2-card-form');if(!form)return;
const current=db.cards.find(x=>x.id===editCard)||{};
const get=name=>form.elements.namedItem(name)?.value||'';
const color=normalizedHex(get('colorCustom'));
const card={...current,name:get('name'),holder:get('holder'),brand:get('brand'),last4:get('last4'),color};
const preview=document.getElementById('v2-card-preview');
if(preview)preview.innerHTML=plastic(card);
}
function openAccount(id){const a=db.accounts.find(x=>x.id===id)||{};editAccount=id||null;
modal(id?'Editar conta':'Cadastrar conta bancária','<form id="v2-account-form">'+
field('Banco','bank',a.bank||'','text','required maxlength="90" list="v2-bank-list"')+
'<datalist id="v2-bank-list">'+BANKS.filter(x=>x!=='Outro').map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>'+
field('Titular','holder',a.holder||'','text','required maxlength="100" autocomplete="name"')+
select('Tipo de conta','type',['Nacional','Internacional'],a.type||'Nacional')+
'<button class="v2-primary">Salvar conta</button></form>');
}
function openFixed(id){
const a=db.fixed.find(x=>x.id===id)||{};editFixed=id||null;
modal(id?'Editar despesa fixa':'Nova despesa fixa','<form id="v2-fixed-form">'+
field('Descrição','name',a.name||'','text','required maxlength="100"')+
select('Categoria','category',FIXED_CATS,a.category||FIXED_CATS[0])+expenseField(a)+
field('Valor previsto (R$)','amount',a.amount??'','number','min="0" step="0.01" required')+
'<div class="v2-two">'+field('Dia do vencimento','due',a.due||10,'number','min="1" max="31" required')+
select('Frequência','frequency',['Mensal','Anual'],a.frequency||'Mensal')+'</div>'+
select('Pagamento','method',['Pix','Débito','Crédito','Dinheiro','Boleto','Transferência'],a.method||'Débito')+
'<label class="v2-field">Conta ou cartão (opcional)<select name="paymentSource"><option value="">Nenhum vínculo</option>'+db.accounts.map(x=>'<option value="conta:'+esc(x.id)+'" '+(a.paymentSource==='conta:'+x.id?'selected':'')+'>'+esc('Conta · '+x.bank+' · '+(x.holder||'Titular não informado'))+'</option>').join('')+db.cards.map(x=>'<option value="cartao:'+esc(x.id)+'" '+(a.paymentSource==='cartao:'+x.id?'selected':'')+'>'+esc('Cartão · '+(x.nickname||x.name))+'</option>').join('')+'</select></label>'+
'<div class="v2-two">'+field('Data de início','start',a.start||month+'-01','date','required')+
field('Data de término (opcional)','end',a.end||'','date')+'</div>'+
'<div class="v2-two">'+field('Total de parcelas (opcional)','termCount',a.termCount||'','number','min="1" max="600"')+field('Parcela atual no início','currentInstallment',a.currentInstallment||1,'number','min="1" max="600"')+'</div>'+
'<label class="v2-check"><input type="checkbox" name="active" '+(a.active!==false?'checked':'')+'> Despesa ativa</label>'+
'<div class="v2-buttons"><button class="v2-primary">Salvar despesa fixa</button>'+(id?'<button type="button" class="v2-secondary v2-danger" data-action="removeFixed:'+id+'">Excluir</button>':'')+'</div></form>');
}
function openInvestment(id){
const a=db.investments.find(x=>x.id===id)||{};editInvestment=id||null;
modal(id?'Editar investimento':'Cadastrar investimento','<form id="v2-invest-form">'+field('Nome','name',a.name||'','text','required maxlength="100"')+
field('Instituição','bank',a.bank||'','text','maxlength="80"')+
select('Tipo','kind',['Renda fixa','Tesouro Direto','CDB','LCI/LCA','Ações','Fundos','Previdência','Criptoativos','Outro'],a.kind||'Renda fixa')+
field('Saldo inicial (R$)','initial',a.initial||0,'number','step="0.01" min="0" required')+
'<div class="v2-buttons"><button class="v2-primary">Salvar investimento</button>'+(id?'<button type="button" class="v2-secondary v2-danger" data-action="removeInvestment:'+id+'">Excluir</button>':'')+'</div></form>');
}
function updateInvestment(id){const a=db.investments.find(x=>x.id===id);if(!a)return;
const entry=a.snapshots?.[month]||{};
modal('Atualização mensal · '+a.name,'<form id="v2-snapshot-form" data-investment="'+esc(id)+'">'+
field('Saldo final de '+monthTitle(month)+' (R$)','balance',entry.balance??'','number','required min="0" step="0.01"')+
field('Aportes do mês (R$)','contribution',entry.contribution||0,'number','min="0" step="0.01" required')+
field('Resgates do mês (R$)','withdrawal',entry.withdrawal||0,'number','min="0" step="0.01" required')+
'<button class="v2-primary">Salvar atualização</button></form>');
}
function editFixedMonth(id){
const f=db.fixed.find(x=>x.id===id);if(!f)return;
const entry=f.payments?.[month]||{};
const occ=fixedOccurrence(f,month);
if(!occ)return;
const a=occ.source;
modal('Editar despesa · '+monthTitle(month),'<form id="v2-fixed-month-form" data-fixed="'+esc(id)+'" data-month="'+month+'">'+
field('Descrição','name',occ.description,'text','required')+field('Valor (R$)','amount',occ.amount,'number','min="0" step=".01" required')+
select('Categoria','category',[...new Set([occ.category,...FIXED_CATS])],occ.category)+expenseField(a)+
select('Situação','state',['Previsto','Confirmado','Pago'],entry.paid?'Pago':(entry.confirmed??(entry.amount!==undefined))?'Confirmado':'Previsto')+
field('Vencimento','dueDate',occ.date,'date','required min="'+month+'-01" max="'+monthDate(month,31)+'"')+
field('Pagamento','date',entry.date||'','date')+
select('Forma de pagamento','method',['Pix','Débito','Crédito','Dinheiro','Boleto','Transferência'],occ.method)+
'<label class="v2-field">Conta ou cartão<select name="paymentSource">'+options([['','Nenhum vínculo'],...sources()],a.paymentSource)+'</select></label>'+
field('Observações','notes',entry.notes||'')+
'<div class="v2-buttons"><button class="v2-primary">Salvar este mês</button><button type="button" class="v2-secondary" data-action="editFixed:'+esc(id)+'">Editar recorrência</button></div></form>');
}
function payFixed(id){const f=db.fixed.find(x=>x.id===id);if(!f)return;const paid=f.payments?.[month]||{};
modal('Pagamento · '+f.name,'<form id="v2-pay-form" data-fixed="'+esc(id)+'">'+
field('Valor do mês (R$)','amount',paid.amount??f.amount,'number','required min="0" step="0.01"')+
field('Data do pagamento','date',paid.date||today(),'date')+
'<label class="v2-check"><input type="checkbox" name="confirmed" '+(paid.confirmed?'checked':'')+'> Valor confirmado (ainda não pago)</label>'+ '<label class="v2-check"><input type="checkbox" name="paid" '+(paid.paid?'checked':'')+'> Marcar como pago</label>'+
'<button class="v2-primary">Salvar mês</button></form>');
}
function download(name,text,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

/* Relatório financeiro de despesas. Opera exclusivamente sobre o orçamento já carregado. */
function reportRange(){
const start=document.getElementById('v2-report-start')?.value||month.slice(0,4)+'-01';
const end=document.getElementById('v2-report-end')?.value||month.slice(0,4)+'-12';
if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(end)||start>end){
alert('Informe um período válido, com mês inicial anterior ou igual ao mês final.');return null;
}
const [a,b]=[start,end].map(x=>Number(x.slice(0,4))*12+Number(x.slice(5,7)));
if(b-a>119){alert('Selecione um intervalo de no máximo 10 anos.');return null}
return {start,end};
}
function reportCents(value){return Math.round((Number(value)||0)*100)}
function reportMoney(cents){return (cents/100).toFixed(2).replace('.',',')}
function expenseReportData(start,end){
const months=[];for(let m=start;m<=end;m=addMonth(m,1))months.push(m);
const rows=[];
const cardName=id=>{const card=db.cards.find(x=>x.id===id);return card?(card.nickname||card.name)+' · '+(card.holder||'Titular não informado'):'Cartão não identificado'};
const accountName=id=>db.accounts.find(x=>x.id===id)?.bank||'';
for(const x of db.items){
const reportMonth=purchaseMonth(x);
if(!spent(x)||reportMonth<start||reportMonth>end)continue;
const onCard=!!x.cardId||x.payment==='Crédito'||x.type==='cartao';
rows.push({
month:reportMonth,date:x.purchaseDate||x.date,description:x.description||'Despesa sem descrição',
type:onCard?'Cartão de crédito':'Despesa avulsa / variável',
category:x.category||'Sem categoria',amount:reportCents(x.amount),status:x.status==='realizado'?'Realizado (lançamento)':'Previsto',
payment:x.payment||'Não informado',card:onCard?cardName(x.cardId):'',
account:accountName(x.accountId),installment:x.installmentNo?(x.installmentNo+'/'+(x.installmentCount||'?')):'',
notes:x.notes||'',source:'Lançamento',uniqueId:x.id||''
});
}
for(const m of months){
for(const fixed of fixedForMonth(m)){
rows.push({
month:m,date:fixed.paid?(fixed.realDate||fixed.date):fixed.date,
description:fixed.description||'Despesa fixa',type:'Despesa fixa',
category:fixed.category||'Sem categoria',amount:reportCents(fixed.amount),
status:fixed.paid?'Pago':'Previsto / não confirmado',
payment:fixed.method||'Não informado',card:'',
account:fixed.source.paymentSource?.startsWith('conta:')?accountName(fixed.source.paymentSource.slice(6)):'',
installment:fixed.source.termCount?fixed.paymentNumber+'/'+fixed.source.termCount:'',
notes:fixed.source.payments?.[m]?.notes||'',source:'Despesa fixa',uniqueId:fixed.id+'_'+m
});
}
}
rows.sort((a,b)=>a.month.localeCompare(b.month)||a.type.localeCompare(b.type)||a.category.localeCompare(b.category)||a.description.localeCompare(b.description));
const total=items=>items.reduce((acc,x)=>acc+x.amount,0);
const summarize=fields=>{
const group=new Map();
for(const r of rows){const key=JSON.stringify(fields.map(f=>r[f]));if(!group.has(key))group.set(key,{values:fields.map(f=>r[f]),count:0,actual:0,planned:0,total:0});
const g=group.get(key);g.count++;g.total+=r.amount;
if(r.status==='Pago'||r.status.startsWith('Realizado'))g.actual+=r.amount;else g.planned+=r.amount;
}
return [...group.values()].sort((a,b)=>b.total-a.total||String(a.values[0]).localeCompare(String(b.values[0]),'pt-BR'));
};
return {start,end,rows,total:total(rows),realized:total(rows.filter(r=>r.status==='Pago'||r.status.startsWith('Realizado'))),
planned:total(rows.filter(r=>r.status!=='Pago'&&!r.status.startsWith('Realizado'))),
byType:summarize(['type']),byCategory:summarize(['type','category']),
byMonth:summarize(['month']),byPayment:summarize(['payment']),byCard:summarize(['card'])};
}
function reportCsvCell(value){
let s=String(value??'');
if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;
return '"'+s.replace(/"/g,'""')+'"';
}
function expenseReportCSV(){
const range=reportRange();if(!range)return;
const r=expenseReportData(range.start,range.end),output=[];
const line=arr=>output.push(arr.map(reportCsvCell).join(';'));
const blank=()=>output.push('');
line(['VETRA · RELATÓRIO DETALHADO DE DESPESAS']);
line(['Período',r.start,r.end]);
line(['Critério','Despesas por data da compra; faturas e pagamentos controlados separadamente no fluxo de caixa']);
line(['Critério de realizado','Lançamento realizado não comprova necessariamente quitação da fatura do cartão']);
line(['Total geral (R$)',reportMoney(r.total)]);
line(['Realizado / pago (R$)',reportMoney(r.realized)]);
line(['Previsto / não confirmado (R$)',reportMoney(r.planned)]);
line(['Quantidade de registros',r.rows.length]);blank();
function section(title,headers,groups){
line([title]);line([...headers,'Quantidade','Realizado (R$)','Previsto (R$)','Total (R$)']);
for(const g of groups)line([...g.values,g.count,reportMoney(g.actual),reportMoney(g.planned),reportMoney(g.total)]);
blank();
}
section('RESUMO POR TIPO',['Tipo'],r.byType);
section('RESUMO POR TIPO E CATEGORIA',['Tipo','Categoria'],r.byCategory);
section('EVOLUÇÃO MENSAL',['Mês'],r.byMonth);
section('RESUMO POR FORMA DE PAGAMENTO',['Forma de pagamento'],r.byPayment);
section('RESUMO POR CARTÃO (SEM DUPLICAR FATURAS)',['Cartão'],r.byCard.filter(g=>g.values[0]));
line(['DETALHAMENTO DE TODOS OS LANÇAMENTOS']);
line(['Competência','Data de referência','Tipo','Categoria','Descrição','Valor (R$)','Situação','Forma de pagamento','Cartão','Conta','Parcela','Origem do registro','Observações']);
for(const x of r.rows)line([x.month,x.date,x.type,x.category,x.description,reportMoney(x.amount),x.status,x.payment,x.card,x.account,x.installment,x.source,x.notes]);
download('VETRA-relatorio-despesas-'+r.start+'-a-'+r.end+'.csv','\uFEFF'+output.join('\r\n'),'text/csv;charset=utf-8');
}
function expenseReportHTML(){
const range=reportRange();if(!range)return;
const r=expenseReportData(range.start,range.end);
const trs=(groups)=>groups.map(g=>'<tr>'+g.values.map(x=>'<td>'+esc(x)+'</td>').join('')+
'<td class="num">'+g.count+'</td><td class="num">'+CM(g.actual/100)+'</td><td class="num">'+CM(g.planned/100)+'</td><td class="num"><strong>'+CM(g.total/100)+'</strong></td></tr>').join('');
const table=(title,headers,groups)=>'<section><h2>'+esc(title)+'</h2><table><thead><tr>'+[...headers,'Registros','Realizado / pago','Previsto','Total'].map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+trs(groups)+'</tbody></table></section>';
const detail=r.rows.map(x=>'<tr><td>'+esc(x.month)+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.category)+'</td>'+
'<td>'+esc(x.description)+(x.installment?' <small>('+esc(x.installment)+')</small>':'')+'</td><td class="num">'+CM(x.amount/100)+'</td><td>'+esc(x.status)+'</td>'+
'<td>'+esc(x.card||x.payment)+'</td></tr>').join('');
const content='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
'<title>VETRA · Relatório de despesas '+esc(r.start)+' a '+esc(r.end)+'</title>'+
'<style>@page{size:A4 landscape;margin:13mm}*{box-sizing:border-box}body{font:12px/1.45 system-ui,Arial,sans-serif;color:#222;margin:24px auto;max-width:1180px;padding:0 18px}'+
'h1{font-size:27px;letter-spacing:-.04em;margin-bottom:2px}h2{font-size:17px;margin:28px 0 8px}p,small{color:#666}.summary{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.box{flex:1;min-width:175px;background:#f5f5f5;padding:15px;border-radius:10px}'+
'.box small{display:block}.box b{font-size:19px}.num{text-align:right;white-space:nowrap}table{width:100%;border-collapse:collapse;font-size:10px}th{text-align:left;background:#eee;border-bottom:1px solid #bbb}th,td{padding:7px 5px;border-bottom:1px solid #e6e6e6;vertical-align:top}tr{break-inside:avoid}'+
'.toolbar{margin-bottom:24px}.toolbar button{border:0;background:#222;color:white;border-radius:8px;padding:10px 18px;cursor:pointer}section{break-inside:auto}footer{margin:30px 0}'+
'@media print{body{margin:0;max-width:none;padding:0}.toolbar{display:none}.box{background:#f5f5f5!important;print-color-adjust:exact}}'+
'</style></head><body><div class="toolbar"><button onclick="window.print()">Imprimir ou salvar em PDF</button></div><h1>VETRA</h1>'+
'<p>Relatório detalhado de despesas · '+esc(monthTitle(r.start))+' a '+esc(monthTitle(r.end))+'</p>'+
'<div class="summary"><div class="box"><small>Total de despesas</small><b>'+CM(r.total/100)+'</b></div>'+
'<div class="box"><small>Realizado / pago</small><b>'+CM(r.realized/100)+'</b></div>'+
'<div class="box"><small>Previsto / não confirmado</small><b>'+CM(r.planned/100)+'</b></div>'+
'<div class="box"><small>Registros</small><b>'+r.rows.length+'</b></div></div>'+
'<p>Critério: competência mensal. Despesas fixas são incluídas uma vez por mês. Compras no cartão são consideradas conforme os lançamentos existentes, sem acrescentar pagamentos de fatura novamente. A situação “realizado” de compras não comprova quitação da fatura.</p>'+
table('Despesas por tipo',['Tipo'],r.byType)+table('Despesas por tipo e categoria',['Tipo','Categoria'],r.byCategory)+
table('Evolução mensal',['Mês'],r.byMonth)+table('Por forma de pagamento',['Forma de pagamento'],r.byPayment)+
table('Por cartão',['Cartão'],r.byCard.filter(g=>g.values[0]))+
'<section><h2>Detalhamento individual</h2><table><thead><tr>'+['Mês','Tipo','Categoria','Descrição / parcela','Valor','Situação','Pagamento / cartão'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+detail+'</tbody></table></section>'+
'<footer><small>Gerado localmente a partir dos registros disponíveis no VETRA. Este documento não substitui comprovantes ou extratos bancários.</small></footer></body></html>';
download('VETRA-relatorio-despesas-'+r.start+'-a-'+r.end+'.html',content,'text/html;charset=utf-8');
}

function csvExport(){const headers=['Data','Tipo','Origem/Estabelecimento','Categoria','Valor','Pagamento','Cartão','Conta','Situação'];const lines=db.items.map(x=>[x.date,x.type,itemLabel(x),x.category,x.amount,x.payment||'',db.cards.find(y=>y.id===x.cardId)?.name||'',db.accounts.find(y=>y.id===x.accountId)?.bank||'',x.status]);download('vetra-v2-lancamentos.csv','\uFEFF'+[headers,...lines].map(a=>a.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8')}
function render(){
 // Keep header controls alive across page renders; the OTP sign-out handler
 // remains bound to #profile while the visible action joins the page heading.
 const previousAction=document.querySelector('.v2-header-add');
 if(previousAction&&previousAction.parentElement!==HDR)HDR.insertBefore(previousAction,HDR.querySelector('#profile'));
 titleNav();
 const pageHtml={movimentos:home,cartoes:cardPurchases,investimentos:investmentsPage,configuracoes:settings,novo:newForm};
 ROOT.innerHTML=(TEMP_LOCAL?'<div class="v2-local-mode-banner" role="status"><div><strong>Modo local temporário</strong><span>Dados salvos apenas neste navegador. Sem sincronização com a nuvem. O histórico do Supabase pode não estar disponível aqui.</span></div><button type="button" class="v2-secondary" data-action="backup">Exportar backup</button></div>':'')+(pageHtml[page]||home)();
 const heading=ROOT.querySelector('.v2-heading');
 const action=HDR.querySelector('.v2-header-add');
 if(heading&&action&&page!=='novo')heading.appendChild(action);
 const picker=ROOT.querySelector('.period');
 if(heading&&picker){heading.appendChild(picker);action?.setAttribute('aria-label','Novo lançamento')}
 else action?.removeAttribute('aria-label');
}
function go(p){page=p;render();window.scrollTo({top:0,behavior:'instant'})}
function setupEntry(){
back=page==='novo'?back:page;draft=null;single=false;editItem=null;mode='despesa';formPayment='Pix';creditType='avista';installmentCountChoice=2;go('novo');
}
function confirmRemoveCard(id){
const c=db.cards.find(x=>x.id===id);if(!c)return;
if(db.items.some(x=>x.cardId===id)||db.fixed.some(x=>x.paymentSource==='cartao:'+id))return alert('O cartão está vinculado a lançamentos ou despesas fixas. Altere esses vínculos antes de excluir.');
if(confirm('Excluir cartão '+c.name+'?')){db.cards=db.cards.filter(x=>x.id!==id);write()}
}
function doAction(action){
if(action==='refine'){
 const panel=ROOT.querySelector('#refine');panel.hidden=!panel.hidden;
 ROOT.querySelector('[aria-controls="refine"]').setAttribute('aria-expanded',String(!panel.hidden));return
}
if(action==='clear'){filters={};render();ROOT.querySelector('#filters input').focus({preventScroll:true});return}
if(action==='scope'){startEdit(editItem,false,single);return}
if(action==='copyItem'){startEdit(editItem,true);return}
if(action==='cancelEdit'){go(back);return}
if(action==='new'){setupEntry();return}
if(action==='prevMonth'||action==='nextMonth'){opened.clear();filters={};month=addMonth(month,action==='prevMonth'?-1:1);render();return}
if(action==='closeModal'){closeModal();return}
if(action==='planning'){go('movimentos');return}
if(action==='transactions'){go('movimentos');return}
if(action.startsWith('openCardInvoice:')){opened.add(action.slice('openCardInvoice:'.length));page='cartoes';render();return}
if(action==='newCard'){openCard(null);return}
if(action==='resetCardColor'){
const form=document.getElementById('v2-card-form');if(!form)return;
const card={...(db.cards.find(x=>x.id===editCard)||{}),name:form.elements.namedItem('name')?.value||''};
const base=suggestedColor(card);
form.elements.namedItem('colorCustom').value='';
form.elements.namedItem('colorHex').value=base;
form.elements.namedItem('colorPicker').value=base;
updateCardPreview();return;
}
if(action==='newAccount'){openAccount(null);return}
if(action==='newFixed'){openFixed(null);return}
if(action==='newInvestment'){openInvestment(null);return}
if(action==='backup'){download(TEMP_LOCAL?'vetra-backup-local-'+today()+'.json':'vetra-v2-backup.json',JSON.stringify(db,null,2),'application/json');return}
if(action==='csv'){csvExport();return}
if(action==='expenseReportCSV'){expenseReportCSV();return}
if(action==='expenseReportHTML'){expenseReportHTML();return}
if(action==='logout'){if(window.VETRA_CLOUD&&!window.VETRA_CLOUD.canLogout())return alert('Existem alterações não sincronizadas. Faça backup antes de sair.');document.getElementById('profile')?.click();return}
const cmd=action.split(':')[0],id=action.slice(cmd.length+1);
if(cmd==='toggle'){if(opened.has(id))opened.delete(id);else opened.add(id);render();return}
if(cmd==='editCard'){openCard(id);return}
if(cmd==='removeCard'){confirmRemoveCard(id);return}
if(cmd==='primary'){db.cards=db.cards.map(x=>({...x,primary:x.id===id}));write();return}
if(cmd==='payCard'){
const purchases=cardBillItems(month,id);
if(!purchases.length&&!cardPayments().some(p=>p.cardId===id&&p.invoiceMonth===month))return;
const allPayments=cardPayments();
const existing=allPayments.find(x=>x.cardId===id&&x.invoiceMonth===month&&x.status==='pago');
modal(existing?'Rever pagamento':'Pagar fatura','<form id="v2-bill" data-id="'+esc(id)+'">'+
field('Valor pago (R$)','amount',Number(existing?.amount??sum(purchases)).toFixed(2),'number','required min=".01" step=".01"')+
field('Data de pagamento','paidAt',existing?.paidAt||monthDate(month,Number(db.cards.find(x=>x.id===id)?.due)||10),'date','required')+
'<label class="v2-field">Conta de origem<select name="accountId">'+options([['','Não informada'],...sources().filter(([k])=>k.startsWith('conta:'))],'conta:'+existing?.accountId)+'</select></label>'+
'<div class="v2-buttons"><button class="v2-primary">Salvar pagamento</button>'+(existing?'<button class="v2-secondary v2-danger" type="button" data-action="undoBill:'+esc(id)+'">Remover pagamento</button>':'')+'</div></form>');return
}
if(cmd==='undoBill'){
 const current=cardPayments().find(p=>p.cardId===id&&p.invoiceMonth===month&&p.status==='pago');
 if(current&&confirm('Remover a confirmação deste pagamento?')){db.settings.cardPayments=cardPayments().filter(p=>p!==current);closeModal();write()}return
}
if(cmd==='editAccount'){openAccount(id);return}
if(cmd==='removeAccount'){
if(cardPayments().some(x=>x.accountId===id)||db.items.some(x=>x.accountId===id)||db.fixed.some(x=>x.paymentSource==='conta:'+id))return alert('Conta vinculada a lançamentos ou despesas fixas. Altere-os antes de excluir.');
if(confirm('Excluir conta bancária?')){db.accounts=db.accounts.filter(x=>x.id!==id);write()}return;
}
if(cmd==='editFixed'){openFixed(id);return}
if(cmd==='removeFixed'){if(confirm('Excluir essa despesa fixa e seu histórico mensal?')){db.fixed=db.fixed.filter(x=>x.id!==id);closeModal();write()}return}
if(cmd==='editFixedMonth'){editFixedMonth(id);return}
if(cmd==='payFixed'){payFixed(id);return}
if(cmd==='editInvestment'){openInvestment(id);return}
if(cmd==='updateInvestment'){updateInvestment(id);return}
if(cmd==='removeInvestment'){if(confirm('Excluir o investimento e seus registros mensais?')){db.investments=db.investments.filter(x=>x.id!==id);closeModal();write()}return}
if(action==='deleteItem'){
const x=db.items.find(y=>y.id===editItem);if(!x)return;
if(confirm(x.installmentGroup&&!single?'Excluir toda a compra parcelada (todas as parcelas)?':'Excluir o lançamento?')){
if(single&&x.installmentGroup)for(const i of db.items)if(i.installmentGroup===x.installmentGroup)i.purchaseTotal=null;
db.items=db.items.filter(y=>x.installmentGroup&&!single?y.installmentGroup!==x.installmentGroup:y.id!==x.id);editItem=null;write();go('movimentos')}return
}
}
function saveEntry(form){
const f=new FormData(form),amount=Number(f.get('amount')),date=String(f.get('date')),name=String(f.get('description')||'').trim();
if(!Number.isFinite(amount)||amount<=0||!date||!name)return alert('Preencha valor, data e descrição.');
const category=String(f.get('category')||'Outros'),status=String(f.get('status')||'realizado'),notes=String(f.get('notes')||''),old=db.items.find(x=>x.id===editItem);
const payment=mode==='despesa'?String(f.get('payment')):'',cardId=payment==='Crédito'?String(f.get('cardId')||''):null,accountId=mode==='receita'||['Pix','Débito','Boleto','Transferência'].includes(payment)?String(f.get('accountId')||''):null;
if(payment==='Crédito'&&!db.cards.some(x=>x.id===cardId))return alert('Cadastre um cartão em Configurações.');
if(['Pix','Débito'].includes(payment)&&!db.accounts.some(x=>x.id===accountId))return alert('Cadastre uma conta em Configurações.');
let count=payment==='Crédito'&&String(f.get('creditType'))==='Parcelado'?Number(f.get('installments')):1;
if(!Number.isInteger(count)||count<1||count>24)return alert('Quantidade de parcelas inválida.');
const firstTracked=count>1?Number(f.get('firstInstallment')||1):1;
const trackedMonth=count>1?String(f.get('firstInstallmentMonth')||''):'';
if(count>1&&(!Number.isInteger(firstTracked)||firstTracked<1||firstTracked>count))return alert('A parcela inicial deve estar entre 1 e '+count+'.');
if(count>1&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(trackedMonth))return alert('Informe o mês de vencimento da parcela inicial.');
if(!single&&old?.installmentGroup&&count>1&&!confirm('Recalcular todas as parcelas desta compra com os valores, datas e situação informados?'))return;
if(!single&&old?.installmentGroup&&count===1&&!confirm('Esta edição substituirá toda a compra parcelada por um lançamento. Continuar?'))return;
const competence=f.get('competence')||'',paidAt=status==='realizado'?(f.get('paidAt')||date):null;
if(single&&old&&payment==='Crédito'){
 const m=competence||creditFirstMonth(date,db.cards.find(c=>c.id===cardId));
 const delta=amount-Number(old.amount);
 const total=Number(old.purchaseTotal??sum(db.items.filter(i=>i.installmentGroup===old.installmentGroup)))+delta;
 for(const i of db.items)if(i.installmentGroup===old.installmentGroup)i.purchaseTotal=total;
 Object.assign(old,{expenseGroup:f.get('expenseGroup')||undefined,description:name,category,status,notes,cardId,payment,accountId,amount,paidAt,purchaseDate:date,date:monthDate(m,Number(db.cards.find(c=>c.id===cardId)?.due)||15),invoiceMonth:m,competence:m});
 month=m;editItem=null;page=back;write();return
}
const oldGroup=single?null:old?.installmentGroup,group=count>1?(oldGroup||uid()):null;
const originals=oldGroup?db.items.filter(i=>i.installmentGroup===oldGroup):[];
if(single&&old?.installmentGroup)for(const i of db.items)if(i.installmentGroup===old.installmentGroup)i.purchaseTotal=null;
if(oldGroup)db.items=db.items.filter(x=>x.installmentGroup!==oldGroup);
else if(old)db.items=db.items.filter(x=>x.id!==old.id);
const base={...(count===1?old:{}),paidAt,competence,invoiceMonth:null,purchaseTotal:null,firstTrackedInstallment:null,firstTrackedMonth:null,type:mode,expenseGroup:mode==='despesa'?(f.get('expenseGroup')||undefined):undefined,incomeOwner:mode==='receita'?(f.get('incomeOwner')||undefined):undefined,description:name,origin:mode==='receita'?name:undefined,category,date,status,notes,payment,cardId,accountId,by:window.VETRA_CURRENT_SESSION?.user?.email||'Local'};
if(count>1){
const card=db.cards.find(x=>x.id===cardId);

const first=trackedMonth;
const cents=Math.round(amount*100),baseCents=Math.floor(cents/count);
for(let i=firstTracked-1;i<count;i++){
 const each=(baseCents+(i===count-1?cents-baseCents*count:0))/100;
 const dueDate=monthDate(addMonth(first,i-(firstTracked-1)),Number(card?.due)||15);
 const previous=originals.find(x=>Number(x.installmentNo)===i+1);
 db.items.push({...previous,...base,id:previous?.id||uid(),amount:each,date:dueDate,purchaseDate:date,purchaseTotal:amount,firstTrackedInstallment:firstTracked,firstTrackedMonth:trackedMonth,
 installmentGroup:group,installmentNo:i+1,installmentCount:count,status})
}
}else{
 const card=db.cards.find(x=>x.id===cardId);
 const billDate=payment==='Crédito'?monthDate(competence||creditFirstMonth(date,card),Number(card?.due)||15):date;
 db.items.push({...base,id:old?.id||uid(),amount,date:billDate,status,invoiceMonth:payment==='Crédito'?ym(billDate):null,purchaseDate:payment==='Crédito'?date:null,installmentGroup:null,installmentNo:null,installmentCount:null});
}
editItem=null;month=trackedMonth||competence||(payment==='Crédito'?creditFirstMonth(date,db.cards.find(x=>x.id===cardId)):ym(date));page=back==='cartoes'&&payment==='Crédito'?'cartoes':'movimentos';filters={};write();
}
document.addEventListener('click',e=>{
const row=e.target.closest('.v2-unified-row');if(row&&!e.target.closest('button')){row.querySelector('button')?.click();return}
const t=e.target.closest('[data-page]');if(t){opened.clear();page=t.dataset.page;section=page==='configuracoes'?'cartoes':section;go(page);return}
const a=e.target.closest('[data-action]');if(a){doAction(a.dataset.action);return}
const s=e.target.closest('[data-section]');if(s){section=s.dataset.section;render();return}
const m=e.target.closest('[data-mode]');if(m){mode=m.dataset.mode;formPayment=mode==='despesa'?'Pix':'';creditType='avista';rerenderEntryPreserving();return}
const ed=e.target.closest('[data-edit-item]');if(ed){startEdit(ed.dataset.editItem);return}
const move=e.target.closest('[data-card-move]');if(move){
const id=move.dataset.cardMove,delta=Number(move.dataset.dir),ordered=db.cards.slice().sort((a,b)=>Number(!!b.primary)-Number(!!a.primary));
const i=ordered.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=ordered.length)return;
if(ordered[i].primary||ordered[j].primary)return alert('O cartão principal permanece em primeiro. Altere o principal para mover.');
[ordered[i],ordered[j]]=[ordered[j],ordered[i]];db.cards=ordered;write();
}
});
function rerenderEntryPreserving(){
const prev=document.getElementById('v2-entry'),values={};
if(prev)for(const element of prev.elements){if(element.name)values[element.name]=element.value}
render();
const next=document.getElementById('v2-entry');
if(next)for(const element of next.elements){
if(element.name&&Object.prototype.hasOwnProperty.call(values,element.name)&&Array.from(element.options||[]).some(o=>o.value===values[element.name])||element.name&&element.tagName!=='SELECT'&&Object.prototype.hasOwnProperty.call(values,element.name)){
 element.value=values[element.name]
}
}
}
document.addEventListener('input',e=>{
if(e.target.closest('#filters')){
 filters[e.target.name]=e.target.value;
 ROOT.querySelector('[aria-controls="refine"] span').textContent=filterCount();
 const node=ROOT.querySelector('.v2-forecast-columns'),tmp=document.createElement('div');tmp.innerHTML=unifiedMonthPanel();node.replaceWith(tmp.querySelector('.v2-forecast-columns'));return
}
const form=e.target.closest?.('#v2-card-form');
if(!form)return;
const name=e.target.name;
const custom=form.elements.namedItem('colorCustom');
const picker=form.elements.namedItem('colorPicker');
const hex=form.elements.namedItem('colorHex');
if(name==='colorPicker'){hex.value=picker.value.toUpperCase();custom.value=hex.value}
if(name==='colorHex'){const parsed=normalizedHex(hex.value);if(parsed){picker.value=parsed;custom.value=parsed}else return}
if(['colorPicker','colorHex','name','holder','brand','last4'].includes(name))updateCardPreview();
});
document.addEventListener('change',e=>{
const entry=e.target.closest('#v2-entry');
if(entry&&['date','cardId','payment'].includes(e.target.name)){
 const c=entry.elements.namedItem('competence');if(c)c.value='';
}
if(e.target.name==='payment'&&entry){formPayment=e.target.value;rerenderEntryPreserving();const c=document.querySelector('#v2-entry [name=competence]');if(c)c.value=''}
if(e.target.name==='creditType'&&entry){creditType=e.target.value==='Parcelado'?'parcelado':'avista';rerenderEntryPreserving()}
if(entry&&['date','cardId','creditType'].includes(e.target.name)){
 const el=document.getElementById('v2-entry').elements,first=el.namedItem('firstInstallmentMonth');
 if(first&&el.date.value)first.value=creditFirstMonth(el.date.value,db.cards.find(c=>c.id===el.cardId.value));
}
if(e.target.name==='installments'&&e.target.closest('#v2-entry')){installmentCountChoice=Number(e.target.value)||2;rerenderEntryPreserving()}
});
document.addEventListener('submit',e=>{
const f=e.target;if(!f.id.startsWith('v2-'))return;e.preventDefault();const v=new FormData(f);
if(f.id==='v2-bill'){
 const cardId=f.dataset.id,all=cardPayments(),existing=all.find(p=>p.cardId===cardId&&p.invoiceMonth===month&&p.status==='pago');
 const item={...existing,id:existing?.id||uid(),cardId,invoiceMonth:month,status:'pago',amount:Number(v.get('amount')),paidAt:v.get('paidAt'),accountId:v.get('accountId').slice(6)||null};
 db.settings.cardPayments=existing?all.map(p=>p===existing?item:p):[...all,item];closeModal();write();return
}
if(f.id==='v2-entry')return saveEntry(f);
if(f.id==='v2-budget'){db.budgets[month]=Number(v.get('amount'));write();return}
if(f.id==='v2-card-form'){
const name=String(v.get('name')||'').trim(),holder=String(v.get('holder')||'').trim(),last4=String(v.get('last4')||'').trim(),closing=Number(v.get('closing')),due=Number(v.get('due'));
if(!name||!Number.isInteger(closing)||closing<1||closing>31||!Number.isInteger(due)||due<1||due>31||(last4&&!/^\d{4}$/.test(last4)))return alert('Confira nome, datas e últimos quatro dígitos.');
const id=editCard||uid(),primary=v.has('primary')||!db.cards.length;
if(primary)db.cards=db.cards.map(x=>({...x,primary:false}));
const existingCard=db.cards.find(x=>x.id===id)||{};
const chosenColor=String(v.get('colorCustom')||'');
if(chosenColor&&!normalizedHex(chosenColor))return alert('Informe uma cor hexadecimal válida.');
const card={...existingCard,id,name,holder,nickname:String(v.get('nickname')||''),brand:String(v.get('brand')||'Outra'),last4,closing,due,primary,color:normalizedHex(chosenColor)};
db.cards=editCard?db.cards.map(x=>x.id===id?{...x,...card}:x):[...db.cards,card];
closeModal();write();return;
}
if(f.id==='v2-account-form'){
const existing=db.accounts.find(x=>x.id===editAccount)||{};
const account={...existing,id:editAccount||uid(),bank:String(v.get('bank')||'').trim(),holder:String(v.get('holder')||'').trim(),type:String(v.get('type'))};
if(!account.bank||!account.holder)return alert('Informe o banco e o titular da conta.');
db.accounts=editAccount?db.accounts.map(x=>x.id===editAccount?account:x):[...db.accounts,account];closeModal();write();return;
}
if(f.id==='v2-fixed-form'){
const name=String(v.get('name')||'').trim(),amount=Number(v.get('amount')),due=Number(v.get('due'));
if(!name||!Number.isFinite(amount)||amount<0||!Number.isInteger(due)||due<1||due>31)return alert('Informe descrição, valor e vencimento válidos.');
const old=db.fixed.find(x=>x.id===editFixed)||{};
const data={...old,id:editFixed||uid(),expenseGroup:v.get('expenseGroup')||undefined,name,amount,due,category:String(v.get('category')),frequency:String(v.get('frequency')),method:String(v.get('method')),paymentSource:String(v.get('paymentSource')||''),start:String(v.get('start')),end:String(v.get('end')||''),termCount:Math.max(0,Number(v.get('termCount')||0)),currentInstallment:Math.max(1,Number(v.get('currentInstallment')||1)),active:v.has('active'),payments:old.payments||{}};
db.fixed=editFixed?db.fixed.map(x=>x.id===editFixed?data:x):[...db.fixed,data];closeModal();write();return;
}
if(f.id==='v2-invest-form'){
const old=db.investments.find(x=>x.id===editInvestment)||{};
const a={...old,id:editInvestment||uid(),name:String(v.get('name')||''),bank:String(v.get('bank')||''),kind:String(v.get('kind')),initial:Number(v.get('initial')||0),snapshots:old.snapshots||{}};
if(!a.name)return alert('Informe nome do investimento.');
db.investments=editInvestment?db.investments.map(x=>x.id===editInvestment?a:x):[...db.investments,a];closeModal();write();return;
}
if(f.id==='v2-snapshot-form'){
const id=f.dataset.investment;
db.investments=db.investments.map(x=>x.id===id?{...x,snapshots:{...(x.snapshots||{}),[month]:{balance:Number(v.get('balance')),contribution:Number(v.get('contribution')),withdrawal:Number(v.get('withdrawal'))}}}:x);closeModal();write();return;
}
if(f.id==='v2-fixed-month-form'){
const id=f.dataset.fixed,m=f.dataset.month;
const raw=String(v.get('amount')||'').trim().replace(/\s/g,'');
const normalized=raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw;
const amount=Number(normalized);
if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||!raw||!Number.isFinite(amount)||amount<0||!/^\d+(?:\.\d{1,2})?$/.test(normalized))return alert('Informe um valor válido, como 181,37.');
const fixed=db.fixed.find(x=>x.id===id);
if(!fixed||!fixedOccurrence(fixed,m))return alert('Despesa fixa não encontrada nesse mês.');
db.fixed=db.fixed.map(x=>x.id===id?{...x,payments:{...(x.payments||{}),[m]:{...(x.payments?.[m]||{}),amount:Math.round(amount*100)/100,paid:v.get('state')==='Pago',confirmed:v.get('state')!=='Previsto',date:v.get('state')==='Pago'?(v.get('date')||v.get('dueDate')):'',dueDate:v.get('dueDate'),notes:v.get('notes'),override:{expenseGroup:v.get('expenseGroup')||'',name:v.get('name'),method:v.get('method'),paymentSource:v.get('paymentSource'),category:v.get('category')}}}}:x);
closeModal();write();return;
}
if(f.id==='v2-pay-form'){
const id=f.dataset.fixed;
const amount=Number(v.get('amount'));
if(!Number.isFinite(amount)||amount<0)return alert('Informe um valor válido.');
const old=db.fixed.find(x=>x.id===id)?.payments?.[month]||{};
db.fixed=db.fixed.map(x=>x.id===id?{...x,payments:{...(x.payments||{}),[month]:{...old,amount:Math.round(amount*100)/100,date:String(v.get('date')),paid:v.has('paid'),confirmed:v.has('confirmed')||v.has('paid')}}}:x);closeModal();write();
}
});
window.VETRA_APP={get:()=>structuredClone(db),replace:(data,store=false)=>{db=normalize(data);if(store&&(TEMP_LOCAL||!window.VETRA_CLOUD?.house))localStorage.setItem(KEY,JSON.stringify(db));render()},render};
const modalHolder=document.createElement('div');modalHolder.id='v2-modal';modalHolder.hidden=true;document.body.append(modalHolder);
titleNav();render();
})();