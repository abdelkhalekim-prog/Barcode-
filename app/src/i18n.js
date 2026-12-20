import {LS} from './state.js';

/* ---------- language + appearance ---------- */
const S={
 ar:{
  tagline:'مساعد الصيدلي الذكي',tab_home:'الرئيسية',tab_cats:'الأقسام',tab_fav:'المفضلة',tab_recent:'الأخيرة',tab_more:'المزيد',
  cats_title:'الأقسام',cats_nahdi:'تسوّق حسب القسم',our_cats:'أقسامنا',sl_sel:'مختارات Smart List',pm_hi:'أولويات Product Mix',viewed:'شاهدتها مؤخرًا',
  more_title:'المزيد',m_lists:'القوائم',m_settings:'الإعدادات',m_lang:'اللغة',m_theme:'الوضع الليلي',m_info:'عن التطبيق',home_upd:d=>`تحديث الصفحة الرئيسية: ${d}`,from_nahdi:'من النهدي أونلاين',items_in:n=>`${n} صنف`,not_in_db:'الأصناف غير الموجودة في بياناتنا لا تظهر',
  loading:'جاري تحميل الأصناف…',unpack:'جاري فك الضغط…',prepare:'جاري التجهيز…',loadfail:'تعذّر تحميل البيانات — افتح الصفحة مرة أخرى وأنت متصل بالإنترنت',
  items:n=>`${n} صنف`,online:'متصل',offline:'أوفلاين',ph:'اسم الصنف أو الكود أو الباركود',clear:'مسح',scan:'مسح باركود',theme:'الوضع الليلي',close:'إغلاق',
  f_all:'الكل',f_express:'إكسبريس',f_global:'جلوبال',f_sl:'Smart List',f_st:'Strategic List',f_pm:'Product Mix',f_fav:'المفضلة',f_recent:'آخر ما شاهدته',f_missing:'غير موجود',f_offers:'العروض',
  quick:'وصول سريع',q_recent:'الأخيرة',featured:'مختارات Smart List',recent:'آخر ما شاهدته',offers:'العروض',seeall:'عرض الكل',updated:d=>`تحديث الأسعار: ${d}`,
  results:n=>`${n} نتيجة`,more:n=>`عرض المزيد (${n})`,cur:'ر.س',
  nf:'الصنف غير موجود',nf_type:'لا توجد نتائج من هذا النوع',showall:'اعرض كل الأنواع',record:'سجّله',nahdi:'تفاصيل إضافية',sl_badge:'Smart List',
  e_fav:'لا توجد أصناف في المفضلة',e_recent:'لم تشاهد أصنافًا بعد',e_missing:'القائمة فارغة',e_offers:'لا توجد عروض حالية',
  hint_express:n=>`${n} صنف إكسبريس — ابحث بالاسم أو امسح الباركود`,hint_global:n=>`${n} صنف جلوبال — ابحث بالاسم أو امسح الباركود`,
  hint_sl:n=>`${n} صنف في Smart List`,
  missing_n:n=>`${n} صنف غير موجود`,copy:'نسخ',del:'حذف',export:'تصدير القائمة',
  p_incl:'شامل الضريبة',p_price:'السعر',p_pre:'قبل الضريبة',p_online:'العرض',p_offer:'سعر العرض',code:'الكود',off:n=>`خصم ${n}%`,
  linear:'خطي',expand:'تكبير',bright:'سطوع',copy_bc:'نسخ الباركود',google:'صور جوجل',fav_add:'المفضلة',fav_del:'في المفضلة',details:'التفاصيل',
  s_desc:'نظرة عامة',s_use:'الاستخدام',s_feat:'أهم المميزات',s_ingr:'المكونات',s_warn:'معلومات مهمة',s_facts:'تفاصيل المنتج',
  recs:'توصيات من نفس الفئة',related:'منتجات مرتبطة',same_brand:'من نفس البراند',source:'المصدر',src_date:d=>`آخر تحديث ${d}`,
  intel_loading:'جاري تحميل معلومات المنتج…',intel_none:'لا توجد معلومات موثقة عن هذا المنتج حتى الآن.',intel_offline:'معلومات المنتج تحتاج اتصالًا بالإنترنت لأول مرة.',
  b_express:'إكسبريس',b_global:'جلوبال',b_sl:'Smart List',b_st:'Strategic List',pm_bm:'الفرع',pm_hd:'التوصيل للمنزل',b_pm:'Product Mix',b_pm3:'أولوية',
  t_copied:t=>`تم النسخ: ${t}`,t_fav_on:'أضيف إلى المفضلة',t_fav_off:'أزيل من المفضلة',t_recorded:'سُجّل في «غير موجود»',t_updated:'تم التحديث لآخر إصدار',t_nf:'الصنف غير موجود',
  scan_title:'امسح الباركود',scan_hint:'وجّه الكاميرا نحو الباركود',scan_fail:'الكاميرا غير متاحة — اسمح بالإذن وحاول مرة أخرى',bc_fail:'تعذّر عرض الباركود',
  csv_h:'الباركود/الكود,التاريخ',csv_name:'اصناف_غير_موجودة.csv',
 },
 en:{
  tagline:'Smart Pharmacy Assistant',tab_home:'Home',tab_cats:'Categories',tab_fav:'Favorites',tab_recent:'Recent',tab_more:'More',
  cats_title:'Categories',cats_nahdi:'Shop by category',our_cats:'Our categories',sl_sel:'Smart List selection',pm_hi:'Product Mix highlights',viewed:'Recently viewed',
  more_title:'More',m_lists:'Lists',m_settings:'Settings',m_lang:'Language',m_theme:'Dark mode',m_info:'About',home_upd:d=>`Homepage updated: ${d}`,from_nahdi:'From Nahdi Online',items_in:n=>`${n} products`,not_in_db:'Products not in our data are not shown',
  loading:'Loading products…',unpack:'Unpacking…',prepare:'Preparing…',loadfail:'Could not load the data — open the page again while online',
  items:n=>`${n} products`,online:'Online',offline:'Offline',ph:'Product name, code or barcode',clear:'Clear',scan:'Scan barcode',theme:'Dark mode',close:'Close',
  f_all:'All',f_express:'Express',f_global:'Global',f_sl:'Smart List',f_st:'Strategic List',f_pm:'Product Mix',f_fav:'Favorites',f_recent:'Recently viewed',f_missing:'Not found',f_offers:'Offers',
  quick:'Quick access',q_recent:'Recent',featured:'Smart List picks',recent:'Recently viewed',offers:'Offers',seeall:'See all',updated:d=>`Prices updated: ${d}`,
  results:n=>`${n} results`,more:n=>`Show more (${n})`,cur:'SAR',
  nf:'Product not found',nf_type:'No results of this type',showall:'Show all types',record:'Record it',nahdi:'More details',sl_badge:'Smart List',
  e_fav:'No favorites yet',e_recent:'No viewed products yet',e_missing:'The list is empty',e_offers:'No current offers',
  hint_express:n=>`${n} Express products — search by name or scan a barcode`,hint_global:n=>`${n} Global products — search by name or scan a barcode`,
  hint_sl:n=>`${n} products in the Smart List`,
  missing_n:n=>`${n} products not found`,copy:'Copy',del:'Delete',export:'Export list',
  p_incl:'Incl. VAT',p_price:'Price',p_pre:'Before VAT',p_online:'Offer',p_offer:'Offer price',code:'Code',off:n=>`${n}% off`,
  linear:'Linear',expand:'Enlarge',bright:'Brightness',copy_bc:'Copy barcode',google:'Google images',fav_add:'Favorite',fav_del:'In favorites',details:'Details',
  s_desc:'Overview',s_use:'How to use',s_feat:'Key benefits',s_ingr:'Ingredients',s_warn:'Important information',s_facts:'Product details',
  recs:'Recommended in this category',related:'Related products',same_brand:'Same brand',source:'Source',src_date:d=>`updated ${d}`,
  intel_loading:'Loading product information…',intel_none:'No verified information for this product yet.',intel_offline:'Product information needs a connection the first time.',
  b_express:'Express',b_global:'Global',b_sl:'Smart List',b_st:'Strategic List',pm_bm:'Brick and Mortar',pm_hd:'Home Delivery',b_pm:'Product Mix',b_pm3:'Priority',
  t_copied:t=>`Copied: ${t}`,t_fav_on:'Added to favorites',t_fav_off:'Removed from favorites',t_recorded:'Recorded in “Not found”',t_updated:'Updated to the latest version',t_nf:'Product not found',
  scan_title:'Scan barcode',scan_hint:'Point the camera at the barcode',scan_fail:'Camera unavailable — allow access and try again',bc_fail:'Could not draw the barcode',
  csv_h:'Barcode/Code,Date',csv_name:'not_found_products.csv',
 }
};
export let LANG=LS.get('lang','ar')==='en'?'en':'ar';
export function t(k,...a){const v=S[LANG][k]??S.ar[k]??k;return typeof v==='function'?v(...a):v;}
export const loc=()=>LANG==='ar'?'ar-EG':'en-US';
export const num=n=>Number(n).toLocaleString(loc());
export const isAr=()=>LANG==='ar';
/** product name in the chosen language, the other one as second line */
export function names(it){const ar=it[2],en=it[1];return LANG==='en'?[en||ar,en&&ar&&ar!==en?ar:'']:[ar||en,ar&&en&&ar!==en?en:''];}
export function applyLang(){
  const h=document.documentElement;h.lang=LANG;h.dir=LANG==='ar'?'rtl':'ltr';
  document.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t(e.dataset.t);});
  document.querySelectorAll('[data-tp]').forEach(e=>{e.placeholder=t(e.dataset.tp);});
  document.querySelectorAll('[data-ta]').forEach(e=>{e.setAttribute('aria-label',t(e.dataset.ta));});
  const b=document.getElementById('langBtn');if(b)b.textContent=LANG==='ar'?'EN':'ع';
}
export function setLang(l){LANG=l;LS.set('lang',l);applyLang();}

let THEME=LS.get('theme','auto');
const sys=()=>matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
export function applyTheme(){const m=THEME==='auto'?sys():THEME;document.documentElement.dataset.theme=m;
  const c=document.getElementById('themeColor');if(c)c.content=m==='dark'?'#0c1220':'#f5f7fa';
  const b=document.getElementById('themeBtn');if(b)b.innerHTML=`<svg class="i"><use href="#i-${m==='dark'?'sun':'moon'}"/></svg>`;}
export function toggleTheme(){const cur=document.documentElement.dataset.theme;THEME=cur==='dark'?'light':'dark';LS.set('theme',THEME);applyTheme();}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(THEME==='auto')applyTheme();});
