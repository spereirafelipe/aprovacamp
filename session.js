'use strict';
const ACSession=(()=>{
 const KEY='aprovacamp-v02-auth';
 function adapter(temporary,persistent,key=KEY){
  const read=(store,k)=>{try{return store?.getItem(k)??null}catch{return null}};
  const remove=(store,k)=>{if(store)store.removeItem(k)};
  let remembered=!read(temporary,key)&&!!read(persistent,key);
  const memory=new Map();
  const selected=()=>remembered?persistent:temporary;
  const storage={getItem:k=>selected()?read(selected(),k):memory.get(k)??null,setItem(k,v){if(selected())selected().setItem(k,v);else memory.set(k,v)},removeItem(k){remove(selected(),k);memory.delete(k)}};
  function choose(remember){
   // Called only before a fresh explicit sign-in, not on a live session.
   if(remember){if(!persistent)throw Error('O navegador não permite manter a sessão neste dispositivo. Desmarque a opção.');const probe=key+'-probe';persistent.setItem(probe,'1');persistent.removeItem(probe)}
   remove(temporary,key);remove(persistent,key);memory.delete(key);remembered=!!remember;
  }
  function clear(){remove(temporary,key);remove(persistent,key);memory.delete(key);remembered=false}
  return {storage,choose,clear,isRemembered:()=>remembered};
 }
 function browser(){let temp=null,local=null;try{temp=window.sessionStorage}catch{}try{local=window.localStorage}catch{}return adapter(temp,local)}
 return Object.freeze({KEY,adapter,browser});
})();