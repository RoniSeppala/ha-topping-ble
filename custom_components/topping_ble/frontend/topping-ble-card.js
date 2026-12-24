/* Generated from frontend/ by npm run build. Do not edit. */
var pe=globalThis,he=pe.ShadowRoot&&(pe.ShadyCSS===void 0||pe.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Ue=Symbol(),rt=new WeakMap,Q=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==Ue)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(he&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=rt.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&rt.set(t,e))}return e}toString(){return this.cssText}},ot=i=>new Q(typeof i=="string"?i:i+"",void 0,Ue),Ie=(i,...e)=>{let t=i.length===1?i[0]:e.reduce((n,s,r)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+i[r+1],i[0]);return new Q(t,i,Ue)},at=(i,e)=>{if(he)i.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),s=pe.litNonce;s!==void 0&&n.setAttribute("nonce",s),n.textContent=t.cssText,i.appendChild(n)}},De=he?i=>i:i=>i instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return ot(t)})(i):i;var{is:en,defineProperty:tn,getOwnPropertyDescriptor:nn,getOwnPropertyNames:sn,getOwnPropertySymbols:rn,getPrototypeOf:on}=Object,fe=globalThis,lt=fe.trustedTypes,an=lt?lt.emptyScript:"",ln=fe.reactiveElementPolyfillSupport,X=(i,e)=>i,Ve={toAttribute(i,e){switch(e){case Boolean:i=i?an:null;break;case Object:case Array:i=i==null?i:JSON.stringify(i)}return i},fromAttribute(i,e){let t=i;switch(e){case Boolean:t=i!==null;break;case Number:t=i===null?null:Number(i);break;case Object:case Array:try{t=JSON.parse(i)}catch{t=null}}return t}},ct=(i,e)=>!en(i,e),dt={attribute:!0,type:String,converter:Ve,reflect:!1,useDefault:!1,hasChanged:ct};Symbol.metadata??=Symbol("metadata"),fe.litPropertyMetadata??=new WeakMap;var w=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=dt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),s=this.getPropertyDescriptor(e,n,t);s!==void 0&&tn(this.prototype,e,s)}}static getPropertyDescriptor(e,t,n){let{get:s,set:r}=nn(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:s,set(o){let l=s?.call(this);r?.call(this,o),this.requestUpdate(e,l,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??dt}static _$Ei(){if(this.hasOwnProperty(X("elementProperties")))return;let e=on(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(X("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(X("properties"))){let t=this.properties,n=[...sn(t),...rn(t)];for(let s of n)this.createProperty(s,t[s])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,s]of t)this.elementProperties.set(n,s)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let s=this._$Eu(t,n);s!==void 0&&this._$Eh.set(s,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let s of n)t.unshift(De(s))}else e!==void 0&&t.push(De(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return at(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),s=this.constructor._$Eu(e,n);if(s!==void 0&&n.reflect===!0){let r=(n.converter?.toAttribute!==void 0?n.converter:Ve).toAttribute(t,n.type);this._$Em=e,r==null?this.removeAttribute(s):this.setAttribute(s,r),this._$Em=null}}_$AK(e,t){let n=this.constructor,s=n._$Eh.get(e);if(s!==void 0&&this._$Em!==s){let r=n.getPropertyOptions(s),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:Ve;this._$Em=s;let l=o.fromAttribute(t,r.type);this[s]=l??this._$Ej?.get(s)??l,this._$Em=null}}requestUpdate(e,t,n,s=!1,r){if(e!==void 0){let o=this.constructor;if(s===!1&&(r=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??ct)(r,t)||n.useDefault&&n.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:s,wrapped:r},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),r!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),s===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,r]of this._$Ep)this[s]=r;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[s,r]of n){let{wrapped:o}=r,l=this[s];o!==!0||this._$AL.has(s)||l===void 0||this.C(s,void 0,r,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};w.elementStyles=[],w.shadowRootOptions={mode:"open"},w[X("elementProperties")]=new Map,w[X("finalized")]=new Map,ln?.({ReactiveElement:w}),(fe.reactiveElementVersions??=[]).push("2.1.2");var Ge=globalThis,ut=i=>i,me=Ge.trustedTypes,pt=me?me.createPolicy("lit-html",{createHTML:i=>i}):void 0,ze="$lit$",C=`lit$${Math.random().toFixed(9).slice(2)}$`,Fe="?"+C,dn=`<${Fe}>`,L=document,Y=()=>L.createComment(""),J=i=>i===null||typeof i!="object"&&typeof i!="function",je=Array.isArray,vt=i=>je(i)||typeof i?.[Symbol.iterator]=="function",Be=`[ 	
\f\r]`,Z=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,ht=/-->/g,ft=/>/g,P=RegExp(`>|${Be}(?:([^\\s"'>=/]+)(${Be}*=${Be}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),mt=/'/g,gt=/"/g,bt=/^(?:script|style|textarea|title)$/i,Ke=i=>(e,...t)=>({_$litType$:i,strings:e,values:t}),u=Ke(1),A=Ke(2),Mn=Ke(3),x=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),_t=new WeakMap,O=L.createTreeWalker(L,129);function yt(i,e){if(!je(i)||!i.hasOwnProperty("raw"))throw Error("invalid template strings array");return pt!==void 0?pt.createHTML(e):e}var xt=(i,e)=>{let t=i.length-1,n=[],s,r=e===2?"<svg>":e===3?"<math>":"",o=Z;for(let l=0;l<t;l++){let d=i[l],p,h,f=-1,v=0;for(;v<d.length&&(o.lastIndex=v,h=o.exec(d),h!==null);)v=o.lastIndex,o===Z?h[1]==="!--"?o=ht:h[1]!==void 0?o=ft:h[2]!==void 0?(bt.test(h[2])&&(s=RegExp("</"+h[2],"g")),o=P):h[3]!==void 0&&(o=P):o===P?h[0]===">"?(o=s??Z,f=-1):h[1]===void 0?f=-2:(f=o.lastIndex-h[2].length,p=h[1],o=h[3]===void 0?P:h[3]==='"'?gt:mt):o===gt||o===mt?o=P:o===ht||o===ft?o=Z:(o=P,s=void 0);let m=o===P&&i[l+1].startsWith("/>")?" ":"";r+=o===Z?d+dn:f>=0?(n.push(p),d.slice(0,f)+ze+d.slice(f)+C+m):d+C+(f===-2?l:m)}return[yt(i,r+(i[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},ee=class i{constructor({strings:e,_$litType$:t},n){let s;this.parts=[];let r=0,o=0,l=e.length-1,d=this.parts,[p,h]=xt(e,t);if(this.el=i.createElement(p,n),O.currentNode=this.el.content,t===2||t===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(s=O.nextNode())!==null&&d.length<l;){if(s.nodeType===1){if(s.hasAttributes())for(let f of s.getAttributeNames())if(f.endsWith(ze)){let v=h[o++],m=s.getAttribute(f).split(C),T=/([.?@])?(.*)/.exec(v);d.push({type:1,index:r,name:T[2],strings:m,ctor:T[1]==="."?_e:T[1]==="?"?ve:T[1]==="@"?be:M}),s.removeAttribute(f)}else f.startsWith(C)&&(d.push({type:6,index:r}),s.removeAttribute(f));if(bt.test(s.tagName)){let f=s.textContent.split(C),v=f.length-1;if(v>0){s.textContent=me?me.emptyScript:"";for(let m=0;m<v;m++)s.append(f[m],Y()),O.nextNode(),d.push({type:2,index:++r});s.append(f[v],Y())}}}else if(s.nodeType===8)if(s.data===Fe)d.push({type:2,index:r});else{let f=-1;for(;(f=s.data.indexOf(C,f+1))!==-1;)d.push({type:7,index:r}),f+=C.length-1}r++}}static createElement(e,t){let n=L.createElement("template");return n.innerHTML=e,n}};function q(i,e,t=i,n){if(e===x)return e;let s=n!==void 0?t._$Co?.[n]:t._$Cl,r=J(e)?void 0:e._$litDirective$;return s?.constructor!==r&&(s?._$AO?.(!1),r===void 0?s=void 0:(s=new r(i),s._$AT(i,t,n)),n!==void 0?(t._$Co??=[])[n]=s:t._$Cl=s),s!==void 0&&(e=q(i,s._$AS(i,e.values),s,n)),e}var ge=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,s=(e?.creationScope??L).importNode(t,!0);O.currentNode=s;let r=O.nextNode(),o=0,l=0,d=n[0];for(;d!==void 0;){if(o===d.index){let p;d.type===2?p=new B(r,r.nextSibling,this,e):d.type===1?p=new d.ctor(r,d.name,d.strings,this,e):d.type===6&&(p=new ye(r,this,e)),this._$AV.push(p),d=n[++l]}o!==d?.index&&(r=O.nextNode(),o++)}return O.currentNode=L,s}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},B=class i{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,s){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=q(this,e,t),J(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==x&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):vt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&J(this._$AH)?this._$AA.nextSibling.data=e:this.T(L.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,s=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=ee.createElement(yt(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===s)this._$AH.p(t);else{let r=new ge(s,this),o=r.u(this.options);r.p(t),this.T(o),this._$AH=r}}_$AC(e){let t=_t.get(e.strings);return t===void 0&&_t.set(e.strings,t=new ee(e)),t}k(e){je(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,s=0;for(let r of e)s===t.length?t.push(n=new i(this.O(Y()),this.O(Y()),this,this.options)):n=t[s],n._$AI(r),s++;s<t.length&&(this._$AR(n&&n._$AB.nextSibling,s),t.length=s)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=ut(e).nextSibling;ut(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},M=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,s,r){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=s,this.options=r,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=c}_$AI(e,t=this,n,s){let r=this.strings,o=!1;if(r===void 0)e=q(this,e,t,0),o=!J(e)||e!==this._$AH&&e!==x,o&&(this._$AH=e);else{let l=e,d,p;for(e=r[0],d=0;d<r.length-1;d++)p=q(this,l[n+d],t,d),p===x&&(p=this._$AH[d]),o||=!J(p)||p!==this._$AH[d],p===c?e=c:e!==c&&(e+=(p??"")+r[d+1]),this._$AH[d]=p}o&&!s&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},_e=class extends M{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},ve=class extends M{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},be=class extends M{constructor(e,t,n,s,r){super(e,t,n,s,r),this.type=5}_$AI(e,t=this){if((e=q(this,e,t,0)??c)===x)return;let n=this._$AH,s=e===c&&n!==c||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,r=e!==c&&(n===c||s);s&&this.element.removeEventListener(this.name,this,n),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},ye=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){q(this,e)}},$t={M:ze,P:C,A:Fe,C:1,L:xt,R:ge,D:vt,V:q,I:B,H:M,N:ve,U:be,B:_e,F:ye},cn=Ge.litHtmlPolyfillSupport;cn?.(ee,B),(Ge.litHtmlVersions??=[]).push("3.3.3");var wt=(i,e,t)=>{let n=t?.renderBefore??e,s=n._$litPart$;if(s===void 0){let r=t?.renderBefore??null;n._$litPart$=s=new B(e.insertBefore(Y(),r),r,void 0,t??{})}return s._$AI(i),s};var We=globalThis,S=class extends w{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=wt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return x}};S._$litElement$=!0,S.finalized=!0,We.litElementHydrateSupport?.({LitElement:S});var un=We.litElementPolyfillSupport;un?.({LitElement:S});(We.litElementVersions??=[]).push("4.2.2");var H={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Ct=i=>(...e)=>({_$litDirective$:i,values:e}),xe=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:Xn}=$t;var Et=i=>i.strings===void 0;var pn={},Tt=(i,e=pn)=>i._$AH=e;var te=Ct(class extends xe{constructor(i){if(super(i),i.type!==H.PROPERTY&&i.type!==H.ATTRIBUTE&&i.type!==H.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Et(i))throw Error("`live` bindings can only contain a single expression")}render(i){return i}update(i,[e]){if(e===x||e===c)return e;let t=i.element,n=i.name;if(i.type===H.PROPERTY){if(e===t[n])return x}else if(i.type===H.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return x}else if(i.type===H.ATTRIBUTE&&t.getAttribute(n)===e+"")return x;return Tt(i),e}});var At="topping_ble",hn={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",buttonAControl:"button.button_a",buttonBControl:"button.button_b",sceneC1Control:"button.scene_c1",sceneC2Control:"button.scene_c2",buttonAFunction:"select.remote_a_key_function_control",buttonBFunction:"select.remote_b_key_function_control",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},$e=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function St(i){return i.endsWith("Control")}var fn=new Map(Object.entries(hn).map(([i,e])=>[e,i]));function Rt(i,e,t){let n={};for(let s of Object.values(i)){if(s?.device_id!==e||s.platform!==At)continue;let r=s.entity_id.split(".",1)[0],o=fn.get(`${r}.${s.translation_key}`);o&&t.includes(o)&&(n[o]??=s.entity_id)}return n}function kt(i){return Object.values(i).find(e=>e?.platform===At&&e.device_id)?.device_id}function b(i){return i&&!["unavailable","unknown",""].includes(i.state)?i:void 0}function _(i){return i?.attributes.pending===!0}var Qe={unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",card:{name:"TOPPING BLE",description:"Controls a TOPPING DX5 II."},compactCard:{name:"TOPPING BLE compact",description:"Power, volume, input and output in little space."},mediumCard:{name:"TOPPING BLE medium",description:"Adds the PEQ with its curve, high gain and crossfeed."},expandedCard:{name:"TOPPING BLE expanded",description:"A full control panel with a volume dial, sound and display settings."},dialCard:{name:"TOPPING BLE dial",description:"A large volume dial with power and mute."},remoteCard:{name:"TOPPING BLE remote",description:"Works like a remote control, with the buttons A, B, C1 and C2."},offline:"Not connected",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:"Calculated PEQ curve, between {lowest} and {highest}",left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:"{name} theme",brightness:"Display brightness",peqName:"{name} ({slot})",peqNames:"Names of the PEQ slots",actions:{title:"Buttons of the remote control",scene:"Scene",hint:"A scene takes about five seconds. A press can be refused, because it can recall a louder level.",pressing:"Waiting for the device to run the function of the button.",recalling:"The device is recalling the scene. This takes five seconds or longer. Until then, only mute works.",dacMode:"These buttons cannot be used while the line out mode is DAC.",unknownFunction:"A button cannot be used while its function is unknown."},choices:"Choices on the device",choicesHint:"Only the marked choices are offered on this card, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},form:{device_id:"Device",name:"Name"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:"Control is not supported with the present settings of the device: {detail}"};var Mt="TOPPING DX5 II",a=Ye(Qe,void 0),Pt=new URL(import.meta.url),gn=3e4,Ot="en",Xe=1/0,Lt=0,Ze=new Set;function Ht(i){return Ze.add(i),()=>Ze.delete(i)}function ne(i){let e=i&&/^[a-z]+(-[a-z0-9]+)*$/i.test(i)?i:"en";e===Ot&&Date.now()<Xe||(Ot=e,Xe=1/0,_n(e))}async function _n(i){let e=++Lt,t,n=!1;if(i!=="en")try{let s=await fetch(new URL(`translations/${i}.json${Pt.search}`,Pt));s.ok?t=await s.json():n=s.status!==404}catch{n=!0}if(e===Lt){Xe=n?Date.now()+gn:1/0,Object.assign(a,Ye(Qe,t));for(let s of Ze)s()}}function Ye(i,e){return Object.fromEntries(Object.entries(i).map(([t,n])=>{let s=vn(e)&&Object.hasOwn(e,t)?e[t]:void 0;return typeof n!="string"?[t,Ye(n,s)]:[t,bn(s,n)?s:n]}))}function vn(i){return typeof i=="object"&&i!==null}function bn(i,e){return typeof i=="string"&&i.trim()!==""&&qt(i)===qt(e)}function qt(i){return[...new Set(i.match(/\{\w+\}/g))].sort().join()}function R(i,e){return i.replace(/\{(\w+)\}/g,(t,n)=>Object.hasOwn(e,n)?e[n]:t)}function yn({language:i,number_format:e}){switch(e){case"comma_decimal":return["en-US","en"];case"decimal_comma":return["de","es","it"];case"space_comma":return["fr","sv","cs"];case"quote_decimal":return["de-CH"];case"none":return"en-US";case"system":return;default:return i}}function xn(i,e){let t=i?.number_format==="none"?{...e,useGrouping:!1}:e;try{return new Intl.NumberFormat(i&&yn(i),t)}catch{return new Intl.NumberFormat("en-GB",t)}}function ie(i,e,t,n){let s=xn(n,{minimumFractionDigits:e,maximumFractionDigits:t}),r=i<=0&&s.format(-i)===s.format(0);return s.format(r?0:i).replace("-","−")}function we(i,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(i)?0:1;return`${ie(i,n,n,t)} dB`}var $n={off:["off","Off"],cPresets:["c_presets","C presets"],sPresets:["s_presets","S presets"],c1:["c1","C1: Small Room"],c2:["c2","C2: Studio"],s1:["s1","S1: Improved"],s2:["s2","S2: bs2b-Default"],s3:["s3","S3: bs2b-ChuMoy"],s4:["s4","S4: bs2b-JanMeier"],low:["low","Low"],high:["high","High"],dac:["dac","DAC"]};function y(i,e){return i!==void 0&&$n[e].includes(i)}function G(i,e){return i?.find(t=>y(t,e))}function Ce(i){return i.split(":",1)[0].replace(/^[a-z]_?\d+$/,e=>e.toUpperCase().replace("_","-"))}var Ee=["EQ1","EQ2","EQ3","EQ4","EQ5","EQ6","EQ7"],wn={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"};function Nt(i,e){return i==="input"?wn[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}function Te(i){return typeof i=="number"&&Number.isFinite(i)?i:void 0}function z(i){return i!==void 0&&/^-?\d+(\.\d+)?$/.test(i)?Number(i)+0:void 0}function Je(i){let e=Te(i?.attributes.step);return e!==void 0&&e>0?e:void 0}function Ut(i,e,t){let n=Math.floor((i-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function Ae(i){let e=z(i?.state),t=Te(i?.attributes.min),n=Te(i?.attributes.max),s=Je(i);if(e===void 0||t===void 0||n===void 0||s===void 0)return;let r=Te(i?.attributes.effective_maximum_db),o=Ut(Math.min(n,r??e),t,s);return o<t?void 0:{min:t,step:s,ceiling:o,level:e,limited:r!==void 0}}function se(i,e){let t=Ut(e,i.min,i.step);return Math.max(i.min,Math.min(t,i.ceiling))}function F(i,e,t){let n=se(i,e+t*i.step);return(n-e)*t>0?n:void 0}var It=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function Dt(i){let e=b(i("controlState")),t=e?.state;if(e&&t!=="available"){let s=e.attributes.detail;return t==="unsupported_setting"&&typeof s=="string"&&s?R(a.unsupportedSetting,{detail:s}):Object.hasOwn(a.controlState,t??"")?a.controlState[t??""]:a.notice.unknownState}if(!e&&!It.some(s=>b(i(s))))return a.notice.unreachable;let n=Ae(b(i("volumeControl")));if(i("volumeControl")&&!n){if(y(i("outputMode")?.state,"dac"))return a.notice.fixedVolume;if((b(i("muteControl"))??i("mute"))?.state==="on")return a.notice.muted}return It.some(s=>i(s)&&!b(i(s)))?(b(i("powerControl"))??i("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:i("volumeControl")&&!n?a.notice.unavailable:n&&!n.limited?a.notice.noLimit:void 0}var Cn=100,Se=class extends S{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=$e;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_gesture;_held;_ignoreSlider=!1;_releaseTimer;_stopTexts;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){ne(e.locale?.language);let t=kt(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e&&ne(e.locale?.language),e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let s=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&t?.locale?.number_format===e?.locale?.number_format&&t?.formatEntityState===e?.formatEntityState&&(!s||t?.devices[s]===e?.devices[s])&&Object.values(this._ids).every((r,o)=>this._seen[o]===e?.states[r]))return;this._seen=Object.values(this._ids).map(r=>e?.states[r]),this._checkVolume(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._stopTexts=Ht(()=>this.requestUpdate()),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._stopTexts?.(),this._forgetVolume(),this._forgetPress()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?Rt(this._hass.entities,e,this.roles):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(St(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}_format(e,t){let n=this._ids[e],s=n===void 0?void 0:this._hass?.states[n];return s&&this._hass?.formatEntityState(s,t)||t}async _call(e,t,n={}){let s=this._ids[e];if(s===void 0||!this._hass)return!1;let r=s.split(".",1)[0];try{return await this._hass.callService(r,t,n,{entity_id:s}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e),s=n?.state,r=t!==s||t!==(this._requested[e]??s);if(!re(n)?.includes(t)||!r){this.requestUpdate();return}let o=this._requested;o[e]=t,await this._call(e,"select_option",{option:t}),o[e]===t&&delete o[e]}_selectValue(e,t){let n=G(re(this._entity(e)),t);n!==void 0&&this._selectOption(e,n)}_volume(){return Ae(b(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._gesture,n=(this._entity("outputControl")??this._entity("output"))?.state,s=n!==this._output;this._output=n,t&&(!e||s||!En(t,e.level)||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let r=this._request;if(r&&e?.level!==r.level){let o=e?r.targets.indexOf(e.level):-1;e&&o>=0?(r.level=e.level,r.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){(this._drag||this._gesture)&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),this._forgetDrag(),this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0,this._gesture=void 0}_forgetPress(){this._held=void 0,window.removeEventListener("pointerup",this._liftPointer)}_takeHold(){let e=this._volume();this._ignoreSlider=!1,this._gesture=e&&{level:e.level,range:e,own:[...this._request?.targets??[]]}}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let s=++n.calls;this._gesture?.own.push(t),this.requestUpdate();let r=await this._call("volumeControl","set_value",{value:t});if(!r){let o=this._gesture?.own??[],l=o.indexOf(t);l>=0&&o.splice(l,1)}this._request===n&&(!r||s===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&F(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_pressPointer(e){clearTimeout(this._releaseTimer),this._held={pointer:e.pointerId},this._drag=void 0,this._takeHold(),window.addEventListener("pointerup",this._liftPointer)}_pressKey(e){this._held&&("pointer"in this._held||e.repeat)||/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)||(clearTimeout(this._releaseTimer),this._held={key:e.key},this._takeHold(),this._ignoreSlider=e.repeat)}_liftPointer=e=>{this._held&&"pointer"in this._held&&this._held.pointer===e.pointerId&&(this._forgetPress(),this._endGesture())};_liftKey(e){this._held&&"key"in this._held&&this._held.key===e.key&&(this._held=void 0,this._endGesture())}_leaveSlider(){this._held&&"pointer"in this._held?this._cancelDrag():(this._held=void 0,this._endGesture())}_losePointer(){this._forgetPress(),this._cancelDrag()}_endGesture(){clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>this._forgetDrag(),Cn)}_dragVolume(e){let t=e.target,n=this._volume(),s=z(t.value);if(this._ignoreSlider||!n||s===void 0){this.requestUpdate();return}this._gesture||this._takeHold(),this._drag=this._drag?{...this._drag,value:s}:{value:s,top:Number(t.max),range:n}}_releaseVolume(){let e=this._drag;this._drag=void 0,this._held||(this._gesture=void 0,this._ignoreSlider=!1),this.requestUpdate();let t=this._volume();if(!e||!t||e.value===e.start)return;let n=this._request?.target??t.level,s=se(t,e.value);e.value!==n&&s!==n&&this._setVolume(t,s)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:z(this._entity("volume")?.state),s=n===void 0?a.unknown:we(n,Je(e),this._hass?.locale),r=oe(this._entity("muteControl")),o=(r??this._entity("mute"))?.state,l=o==="on",d=t!==void 0&&(this._request!==void 0||_(e));return{range:t,shown:n,level:s,mute:r,muteState:o,muted:l,pending:d}}render(){let e=this._hass,t=this._config;if(!e||!t)return c;let n=t.device_id?e.devices[t.device_id]:void 0,s=t.name||n?.name_by_user||n?.name||Mt;if(Object.keys(this._ids).length===0)return u`<ha-card>
                <div class="content">
                    <h2 class="name">${s}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let r=this._isLive()?Dt(o=>this._entity(o)):a.notice.disconnected;return u`<ha-card>
            <div class=${this.contentClass()} @keydown=${Tn}>
                ${this.renderContent(s)}
                <div class="notice" role="status" aria-live="polite">
                    ${r?u`<p>${r}</p>`:c}
                </div>
            </div>
        </ha-card>`}_renderRange(e,t,n,s){return u`<input
            type="range"
            aria-label=${a.volume}
            aria-valuetext=${n}
            aria-busy=${s?"true":"false"}
            min=${e.min}
            max=${this._drag?.top??Math.max(e.ceiling,t)}
            step=${e.step}
            .value=${te(String(t))}
            @pointerdown=${this._pressPointer}
            @keydown=${this._pressKey}
            @keyup=${this._liftKey}
            @blur=${this._leaveSlider}
            @input=${this._dragVolume}
            @change=${this._releaseVolume}
            @pointercancel=${this._losePointer}
            @touchcancel=${this._losePointer}
        />`}};function En(i,e){if(e===i.level)return!0;let t=i.own.indexOf(e);return t<0?!1:(i.level=e,i.own.splice(0,t+1),!0)}function oe(i){return i?.state==="on"||i?.state==="off"?i:void 0}function re(i){let e=b(i)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===i?.state)?e:void 0}function Tn(i){i.repeat&&i.target.localName==="button"&&i.preventDefault()}function Vt(i){let e=i.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(i.key)||i.key.length===1&&i.key!==" "&&!i.ctrlKey&&!i.metaKey)||An(e))){i.preventDefault();try{e.showPicker()}catch{}}}function An(i){try{return i.matches(":open")}catch{return!1}}var N=[{name:"C1",value:"c1",kind:"cPresets",role:"crossfeedCControl"},{name:"C2",value:"c2",kind:"cPresets",role:"crossfeedCControl"},{name:"S1",value:"s1",kind:"sPresets",role:"crossfeedSControl"},{name:"S2",value:"s2",kind:"sPresets",role:"crossfeedSControl"},{name:"S3",value:"s3",kind:"sPresets",role:"crossfeedSControl"},{name:"S4",value:"s4",kind:"sPresets",role:"crossfeedSControl"}];var Bt=Ie`
    :host {
        --accent: var(--primary-color, #03a9f4);
        --on-accent: var(--text-primary-color, #fff);
        --text: var(--primary-text-color, #212121);
        --text-secondary: var(--secondary-text-color, #727272);
        --warning: var(--warning-color, #ffa600);
        --tint: color-mix(in srgb, var(--accent) 18%, transparent);
        --surface: color-mix(in srgb, var(--text) 7%, transparent);
        --line: color-mix(in srgb, var(--text) 13%, transparent);
        --mdc-icon-size: 20px;
        display: block;
    }

    .content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 16px;
        color: var(--text);
        font-size: 14px;
        line-height: 20px;
        container-type: inline-size;
    }

    .compact {
        gap: 12px;
    }

    .header,
    .volume,
    .display {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .titles {
        flex: 1;
        min-width: 0;
    }

    .name {
        margin: 0;
        overflow: hidden;
        font-size: 16px;
        font-weight: 500;
        line-height: 22px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .subtitle,
    .status {
        color: var(--text-secondary);
        font-size: 13px;
        line-height: 18px;
    }

    .status {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .hint,
    .secondary {
        margin: 8px 0 0;
        color: var(--text-secondary);
    }

    .badge {
        display: grid;
        flex: none;
        place-items: center;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: var(--tint);
        color: var(--accent);
        --mdc-icon-size: 24px;
    }

    .off .badge {
        background: var(--surface);
        color: var(--text-secondary);
    }

    .dot {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        margin-inline-end: 6px;
        border-radius: 50%;
        background: var(--success-color, #4caf50);
    }

    .off .dot {
        background: var(--disabled-text-color, #bdbdbd);
    }

    /* Titles of sections and of single controls */

    .label,
    .panel-label {
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 500;
        line-height: 18px;
    }

    :is(.group, .choice-group) > .label {
        margin-bottom: 6px;
    }

    /* Buttons */

    button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        box-sizing: border-box;
        min-width: 0;
        margin: 0;
        border: none;
        background: transparent;
        color: var(--text);
        font: inherit;
        cursor: pointer;
        touch-action: manipulation;
        transition:
            background-color 0.15s,
            color 0.15s;
    }

    button:disabled,
    button[aria-disabled="true"],
    select:disabled {
        cursor: default;
    }

    /* A choice in use stays readable, also if no other one can be made. */
    button:disabled:not(:is(.pills, .segments, .tiles) > [aria-pressed="true"]),
    button[aria-disabled="true"] {
        opacity: 0.45;
    }

    :is(button, select, input, summary, .slider):focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    /* A change that the device has not confirmed yet. */
    [aria-busy="true"]:is(button, select, .level, .bar) {
        animation: unconfirmed 1.2s ease-in-out infinite alternate;
    }

    @keyframes unconfirmed {
        to {
            opacity: 0.55;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        [aria-busy="true"]:is(button, select, .level, .bar) {
            opacity: 0.65;
            animation: none;
        }
    }

    .round {
        flex: none;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: var(--surface);
        --mdc-icon-size: 22px;
    }

    .powerControl.round[aria-pressed="true"] {
        background: var(--tint);
        color: var(--accent);
    }

    .muteControl[aria-pressed="true"] {
        background: color-mix(in srgb, var(--warning) 22%, transparent);
    }

    .switch {
        flex: none;
        justify-content: flex-start;
        width: 44px;
        height: 24px;
        padding: 3px;
        border-radius: 12px;
        background: color-mix(in srgb, var(--text) 26%, transparent);
    }

    .switch .knob {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--on-accent);
        box-shadow: 0 1px 2px rgb(0 0 0 / 35%);
        transition: translate 0.15s;
    }

    .switch[aria-checked="true"] {
        background: var(--accent);
    }

    .switch[aria-checked="true"] .knob {
        translate: 20px 0;
    }

    .switch:dir(rtl)[aria-checked="true"] .knob {
        translate: -20px 0;
    }

    /* Groups of choices */

    .empty {
        color: var(--text-secondary);
    }

    .pills {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
    }

    .pills button {
        height: 34px;
        padding: 0 12px;
        border-radius: 17px;
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
        --mdc-icon-size: 16px;
    }

    .line .pills button {
        flex: 1 0 auto;
    }

    /* The selected choice of a group. What is only switched on is tinted instead. */
    :is(.pills, .segments, .tiles) button[aria-pressed="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    /* The column of the titles is as wide as the longest one, so that the buttons are aligned. */
    .lines {
        display: grid;
        grid-template-columns: minmax(42px, auto) minmax(0, 1fr);
        align-items: baseline;
        gap: inherit;
        column-gap: 12px;
    }

    .line {
        display: contents;
    }

    .segments {
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        gap: 3px;
        box-sizing: border-box;
        padding: 3px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--surface);
    }

    .segments button {
        gap: 5px;
        height: 34px;
        padding: 0 4px;
        border-radius: 9px;
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
        --mdc-icon-size: 16px;
    }

    .segments .empty {
        padding: 7px 8px;
        text-align: center;
    }

    .segments.small {
        display: inline-flex;
        flex: none;
        padding: 2px;
        border-radius: 9px;
    }

    .segments.small button {
        height: 24px;
        padding: 0 10px;
        border-radius: 7px;
        font-size: 12px;
    }

    .segments.high button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--warning) 24%, transparent);
        box-shadow: inset 0 0 0 1px var(--warning);
        color: var(--text);
    }

    .tiles {
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        gap: 8px;
    }

    .tiles button {
        position: relative;
        flex-direction: column;
        gap: 4px;
        height: 64px;
        padding: 6px 4px;
        border-radius: 14px;
        background: var(--surface);
        font-size: 12px;
        font-weight: 500;
        line-height: 16px;
        --mdc-icon-size: 22px;
    }

    .tiles .check {
        position: absolute;
        inset-block-start: 6px;
        inset-inline-end: 6px;
        display: grid;
        place-items: center;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--on-accent);
        color: var(--accent);
        --mdc-icon-size: 12px;
    }

    .off :is(.pills, .segments, .tiles) button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--text) 16%, transparent);
        box-shadow: none;
        color: var(--text-secondary);
    }

    .off .tiles .check {
        display: none;
    }

    .off :is(.level, .chip ha-icon) {
        color: var(--text-secondary);
    }

    .off .curve {
        filter: grayscale(1);
        opacity: 0.6;
    }

    /* Lists */

    select {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        height: 38px;
        padding-block: 0;
        padding-inline: 12px 30px;
        border: 1px solid var(--line);
        border-radius: 10px;
        appearance: none;
        background:
            linear-gradient(45deg, transparent 50%, var(--text-secondary) 50%) calc(100% - 17px)
                16px / 5px 5px no-repeat,
            linear-gradient(-45deg, transparent 50%, var(--text-secondary) 50%) calc(100% - 12px)
                16px / 5px 5px no-repeat,
            var(--surface);
        color: var(--text);
        font: inherit;
        text-overflow: ellipsis;
        cursor: pointer;
    }

    select:dir(rtl) {
        background-position:
            12px 16px,
            17px 16px,
            0 0;
    }

    select:disabled {
        color: var(--text-secondary);
        opacity: 0.6;
    }

    option {
        background: var(--card-background-color, #fff);
        color: var(--text);
    }

    /* Volume */

    .level {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .muted-level {
        color: var(--text-secondary);
        font-size: 12px;
        font-weight: 400;
    }

    .fill .muted-level {
        color: inherit;
    }

    input {
        appearance: none;
        box-sizing: border-box;
        min-width: 0;
        margin: 0;
        background: transparent;
        cursor: pointer;
        /* Scrolling the page over the slider must not change the volume. */
        touch-action: pan-y;
    }

    .bar {
        --grip: 22px;
        position: relative;
        flex: 1;
        height: 42px;
        min-width: 0;
        overflow: hidden;
        border-radius: 14px;
        background: var(--tint);
    }

    .bar.fixed {
        background: var(--surface);
    }

    .bar:focus-within:has(:focus-visible) {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    .bar .level,
    .fill > span {
        position: absolute;
        inset-inline-start: 14px;
        font-size: 15px;
        font-weight: 500;
        line-height: 42px;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }

    .fill {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: calc(var(--grip) + (100% - var(--grip)) * var(--share));
        overflow: hidden;
        border-radius: 14px;
        background: var(--accent);
        color: var(--on-accent);
    }

    .bar input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        outline: none;
    }

    .bar input::-webkit-slider-runnable-track {
        height: 42px;
    }

    .bar input::-moz-range-track {
        height: 42px;
    }

    .bar input::-webkit-slider-thumb {
        appearance: none;
        width: var(--grip);
        height: 42px;
        border: none;
        background: linear-gradient(var(--on-accent), var(--on-accent)) center / 4px 20px no-repeat;
    }

    .bar input::-moz-range-thumb {
        width: var(--grip);
        height: 42px;
        border: none;
        border-radius: 0;
        background: linear-gradient(var(--on-accent), var(--on-accent)) center / 4px 20px no-repeat;
    }

    .routes {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
        gap: 12px;
    }

    /* PEQ and chips of the medium card */

    .peq {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
        gap: 12px;
        align-items: stretch;
    }

    .field {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 10px;
        min-width: 0;
    }

    .field-head,
    .with-switch {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 28px;
    }

    .curve {
        /* Frequencies rise from left to right in every language. */
        direction: ltr;
        position: relative;
        margin: 0;
        padding: 6px 8px 4px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--surface);
    }

    .curve svg {
        display: block;
        width: 100%;
        height: 76px;
        overflow: visible;
    }

    .curve .grid {
        stroke: var(--line);
        vector-effect: non-scaling-stroke;
    }

    .curve .line {
        fill: none;
        stroke: var(--accent);
        stroke-linejoin: round;
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
    }

    .curve .second {
        stroke: var(--text-secondary);
        stroke-dasharray: 4 3;
        stroke-width: 1.5;
    }

    .curve .area {
        fill: color-mix(in srgb, var(--accent) 16%, transparent);
    }

    .curve.dimmed .line {
        stroke: var(--text-secondary);
    }

    .curve figcaption {
        position: relative;
        height: 14px;
    }

    .curve :is(figcaption span, .scale) {
        position: absolute;
        color: var(--text-secondary);
        font-size: 10px;
        line-height: 14px;
    }

    .curve figcaption span {
        inset-inline-start: calc(100% * var(--at));
        translate: calc(-100% * var(--at));
    }

    .curve .scale {
        inset-inline-start: 8px;
    }

    .curve .top {
        inset-block-start: 4px;
    }

    .curve .bottom {
        inset-block-end: 18px;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 12px;
    }

    .chip {
        height: 34px;
        padding-block: 0;
        padding-inline: 10px 14px;
        border-radius: 17px;
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        --mdc-icon-size: 18px;
    }

    .chip[aria-pressed="true"] {
        background: var(--tint);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
    }

    .chip[aria-pressed="true"] ha-icon {
        color: var(--accent);
    }

    .chip.gain[aria-pressed="true"] {
        background: color-mix(in srgb, var(--warning) 22%, transparent);
        box-shadow: inset 0 0 0 1px var(--warning);
    }

    .chip.gain[aria-pressed="true"] ha-icon {
        color: var(--warning);
    }

    .chip:disabled {
        opacity: 0.55;
    }

    /* Volume dial */

    .dial {
        position: relative;
        width: min(100%, 260px);
        margin: -4px auto -34px;
    }

    .dial svg {
        display: block;
        width: 100%;
    }

    .slider {
        border-radius: 50%;
    }

    .tick {
        stroke: color-mix(in srgb, var(--text) 24%, transparent);
        stroke-width: 1.5;
    }

    .tick.lit {
        stroke: var(--accent);
    }

    .arc {
        fill: none;
        stroke: var(--surface);
        stroke-linecap: round;
        stroke-width: 14;
    }

    .arc.value {
        stroke: var(--accent);
    }

    .handle {
        fill: var(--card-background-color, #fff);
        stroke: var(--accent);
        stroke-width: 4;
        pointer-events: none;
    }

    .grip {
        fill: transparent;
        cursor: grab;
        /* The finger turns the handle, so the page must not scroll. */
        touch-action: none;
    }

    .grip:active {
        cursor: grabbing;
    }

    .readout {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        pointer-events: none;
    }

    .readout .level {
        font-size: 34px;
        font-weight: 400;
        line-height: 40px;
    }

    /* “Muted” or “Unknown”. Long in some languages, and must stay inside the ring. */
    .readout .words {
        max-width: 66%;
        font-size: 22px;
        line-height: 28px;
        text-align: center;
        text-wrap: balance;
        white-space: normal;
        overflow-wrap: anywhere;
    }

    .caption {
        color: var(--text-secondary);
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.1em;
        line-height: 16px;
        text-transform: uppercase;
    }

    .caption .muted-level {
        font-size: 14px;
        letter-spacing: 0;
        text-transform: none;
    }

    .steps {
        position: relative;
        display: flex;
        justify-content: center;
        gap: 10px;
    }

    /* Remote control */

    .pad {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
    }

    .pad .level {
        font-size: 34px;
        line-height: 40px;
        text-align: center;
        white-space: normal;
        overflow-wrap: anywhere;
    }

    .pad .muted-level {
        white-space: nowrap;
    }

    .pad .steps {
        gap: 14px;
    }

    .pad .round {
        width: 56px;
        height: 56px;
        --mdc-icon-size: 26px;
    }

    .keys {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
        gap: 8px;
    }

    .key {
        flex-direction: column;
        justify-content: flex-start;
        gap: 0;
        min-height: 56px;
        padding: 8px 6px;
        border-radius: 12px;
        background: var(--surface);
    }

    .key-name {
        font-size: 16px;
        font-weight: 500;
        line-height: 22px;
    }

    .key-label {
        color: var(--text-secondary);
        font-size: 12px;
        line-height: 16px;
        overflow-wrap: anywhere;
    }

    .actions .subtitle {
        margin: 6px 0 0;
    }

    /* Panels of the expanded card */

    .display > ha-icon {
        flex: none;
        color: var(--text-secondary);
    }

    .panels {
        display: grid;
        gap: 8px;
    }

    .panels + .panels {
        margin-top: 8px;
    }

    .panels.two {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    }

    .panels.three {
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
    }

    .panel {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        box-sizing: border-box;
        min-width: 0;
        padding: 10px 12px;
        border-radius: 14px;
        background: var(--surface);
    }

    .panel.stacked {
        flex-direction: column;
        align-items: stretch;
        justify-content: flex-start;
        gap: 6px;
    }

    .three .panel-label {
        display: flex;
        align-items: center;
        min-height: 24px;
    }

    .panel .segments:not(.small) {
        padding: 2px;
        border-radius: 10px;
    }

    .panel .segments:not(.small) button {
        height: 32px;
        border-radius: 8px;
    }

    .display {
        padding: 10px 12px;
        border-radius: 14px;
        background: var(--surface);
    }

    .display .segments {
        flex: 0 1 230px;
    }

    /* The menu for the enabled choices */

    .choices {
        border-radius: 14px;
        background: var(--surface);
    }

    summary {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 12px;
        border-radius: 14px;
        font-weight: 500;
        list-style: none;
        cursor: pointer;
    }

    summary::-webkit-details-marker {
        display: none;
    }

    summary span {
        flex: 1;
    }

    summary ha-icon {
        color: var(--text-secondary);
    }

    .arrow {
        transition: rotate 0.15s;
    }

    [open] .arrow {
        rotate: 180deg;
    }

    .choices p {
        margin: 0;
        padding: 0 12px 4px;
    }

    .choice-group {
        padding: 8px 12px;
    }

    .choice-group:last-child {
        padding-bottom: 14px;
    }

    .choices .pills button {
        height: 32px;
        box-shadow: inset 0 0 0 1px var(--line);
        background: transparent;
    }

    .choices .pills button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--accent) 22%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
        color: var(--text);
    }

    .off .choices .pills button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--text) 16%, transparent);
        box-shadow: none;
    }

    /* The explanation of what cannot be controlled */

    .notice:not(:has(p)) {
        display: none;
    }

    .notice p {
        margin: 0;
        padding: 6px 12px;
        border-inline-start: 4px solid var(--warning);
        font-size: 13px;
        line-height: 18px;
        overflow-wrap: anywhere;
    }

    .off .notice p {
        border-color: var(--line);
        color: var(--text-secondary);
    }

    /* Narrow cards */

    @container (max-width: 400px) {
        .segments.tight ha-icon {
            display: none;
        }

        .panels.three {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            grid-auto-flow: row;
        }

        .panels.three > :last-child:nth-child(odd) {
            grid-column: 1 / -1;
        }
    }

    @container (max-width: 240px) {
        .readout .level {
            font-size: 26px;
        }
    }

    @container (max-width: 300px) {
        .panels.three {
            grid-template-columns: minmax(0, 1fr);
        }

        .lines {
            grid-template-columns: minmax(0, 1fr);
        }

        .line .label {
            display: none;
        }

        .display {
            flex-wrap: wrap;
        }

        .display .segments {
            flex: 1 1 100%;
        }
    }
`;var U=[...$e,"samplingRate","enabledInputs","enabledOutputs"],Gt=[{role:"buttonAControl",name:"A",functionRole:"buttonAFunction"},{role:"buttonBControl",name:"B",functionRole:"buttonBFunction"},{role:"sceneC1Control",name:"C1"},{role:"sceneC2Control",name:"C2"}],Re=Gt.flatMap(i=>"functionRole"in i?[i.role,i.functionRole]:[i.role]),$=class extends Se{static styles=Bt;roles=U;_crossfeedKind="cPresets";_wantedCrossfeed;_running;setConfig(e){let t=this._config?.device_id;super.setConfig(e),e.device_id!==t&&(this._running=void 0)}_has(e){return this._ids[e]!==void 0}get _power(){return(oe(this._entity("powerControl"))??b(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return b(this._entity(e))?.state}_enabled(e){return E(this._entity(e),"enabled")}_offered(e,t,n){let s=this._enabled(t);return s?e.filter(r=>s.includes(Ce(r))||r===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=z(this._value("samplingRate")),n=this._value("input")===void 0?"inputControl":"input",s=this._value(n);return[s===void 0?void 0:this._format(n,s),t===void 0?void 0:`${ie(t,0,2,this.hass?.locale)} kHz`].filter(Boolean).join(" · ")||a.on}_renderHeader(e){return u`<div class="header">
            <div class="badge" aria-hidden="true"><ha-icon icon="mdi:audio-video"></ha-icon></div>
            <div class="titles">
                <h2 class="name">${e}</h2>
                <div class="status"><span class="dot" aria-hidden="true"></span>${this._stream()}</div>
            </div>
            ${this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}
        </div>`}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high",n=e==="on"||e==="off"?a.mute:a.muteUnknown;return this._renderRoundButton("muteControl",e,n,t)}_renderRoundButton(e,t,n,s){if(!this._has(e))return c;let r=oe(this._entity(e));return u`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${_(r)?a.unconfirmed:n}
            aria-pressed=${t==="on"?"true":t==="off"?"false":c}
            aria-busy=${_(r)?"true":"false"}
            ?disabled=${!r}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${s} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{pending:e,mute:t}=this._volumeView(),n=e||_(t);return u`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${n?"true":"false"}
            title=${n?a.unconfirmed:c}
            >${this._levelText()}</span
        >`}_levelText(){let{level:e,muted:t}=this._volumeView();return t?u`${a.muted} <span class="muted-level">${e}</span>`:this._muteUnknown?u`${e} <span class="muted-level">${a.muteUnknown}</span>`:e}get _muteUnknown(){let{muteState:e}=this._volumeView();return this._power==="on"&&e!==void 0&&!/^(on|off)$/.test(e)}_renderBar(){let{range:e,shown:t,level:n,pending:s}=this._volumeView();return u`<div
            class="bar ${e?"":"fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${s?"true":"false"}
        >
            ${this._renderLevel()}
            ${e&&t!==void 0?u`<div class="fill" aria-hidden="true"><span>${this._levelText()}</span></div>
                      ${this._renderRange(e,t,n,s)}`:c}
        </div>`}_renderSteps(){return u`<div class="steps">
            ${this._renderStep(-1)} ${this._renderMuteButton()} ${this._renderStep(1)}
        </div>`}_renderStep(e){if(!this._has("volumeControl"))return c;let{range:t,shown:n}=this._volumeView(),s=e>0?"plus":"minus",r=e>0?a.volumeUp:a.volumeDown,o=t&&n!==void 0&&F(t,n,e)!==void 0;return u`<button
            type="button"
            class="round ${s}"
            aria-label=${r}
            title=${r}
            ?disabled=${!t}
            aria-disabled=${o?"false":"true"}
            @click=${()=>this._stepVolume(e)}
        >
            <ha-icon icon="mdi:${s}" aria-hidden="true"></ha-icon>
        </button>`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_route(e){let t=`${e}Control`,n=this._entity(t),s=re(n),r=s?n?.state:this._value(e)??n?.state,o=r!==void 0&&!["unavailable","unknown"].includes(r),l=s??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??[],d=o&&!l.includes(r)?[...l,r]:l;return{role:t,control:n,shown:d,active:r,usable:s!==void 0}}_routes(e){let{role:t,control:n,shown:s,active:r,usable:o}=this._route(e);return s.map(l=>({label:this._format(t,l),icon:Nt(e,l),active:l===r,pending:l===r&&_(n),usable:o,choose:()=>{this._selectOption(t,l)}}))}_renderRouteList(e,t){let{role:n,control:s,shown:r,active:o,usable:l}=this._route(e);return this._renderList(e,t,r.map(d=>[d,this._format(n,d)]),o,l,_(s),d=>{this._selectOption(n,d)})}_renderRows(){let e=(t,n)=>u`<div class="line ${t}">
                <span class="label" aria-hidden="true">${n}</span>
                ${this._renderChoices("pills",n,this._routes(t))}
            </div>`;return u`<div class="lines">
            ${e("input",a.input)} ${e("output",a.output)}
        </div>`}_optionChoices(e){let t=this._entity(e);return(re(t)??[]).map(n=>({label:this._format(e,n),active:n===t?.state,pending:n===t?.state&&_(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,s=""){let r=n.length>4?Math.ceil(n.length/2):n.length||1;return u`<div
            class="${e} ${s} ${r>3?"tight":""}"
            style="--columns: ${r}"
            role="group"
            aria-label=${t}
        >
            ${n.length===0?u`<span class="empty">${a.unavailable}</span>`:n.map(o=>u`<button
                              type="button"
                              aria-pressed=${o.active?"true":"false"}
                              aria-busy=${o.pending?"true":"false"}
                              title=${o.title??(o.pending?a.unconfirmed:c)}
                              ?disabled=${!o.usable}
                              @click=${o.choose}
                          >
                              ${o.icon?u`<ha-icon icon=${o.icon} aria-hidden="true"></ha-icon>`:c}
                              <span>${o.label}</span>
                              ${e==="tiles"&&o.active?u`<ha-icon
                                        class="check"
                                        icon="mdi:check"
                                        aria-hidden="true"
                                    ></ha-icon>`:c}
                          </button>`)}
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let r=(o,l)=>({label:l,active:!1,pending:_(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[r("turn_off",a.off),r("turn_on",a.on)],`small ${e}`)}let s=oe(n);return nt(e,t,s?.state==="on",s,()=>this._toggle(e))}_renderList(e,t,n,s,r,o,l){let d=n.some(([p])=>p===s);return u`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:c}
            ?disabled=${!r}
            @keydown=${Vt}
            @change=${p=>{l(p.currentTarget.value),this.requestUpdate()}}
        >
            ${d?c:u`<option value="" disabled .selected=${te(!0)}>
                      ${r?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([p,h])=>u`<option value=${p} .selected=${te(p===s)}>
                        ${h}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,s=r=>this._format(e,r)){let r=this._entity(e),o=E(r,"options"),l=r!==void 0&&r.state!=="unavailable"&&o!==void 0,d=b(r)?.state,p=l?this._offered(o,n,d):[];return this._renderList(e,t,p.map(h=>[h,s(h)]),d,l,_(r),h=>{d===void 0&&o?.includes(h)?this._call(e,"select_option",{option:h}):this._selectOption(e,h)})}_renderPeqList(e){let t=this._config?.peq_names;return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",n=>{let s=t?.[n]?.trim()||this._profileName(n);return s?R(a.peqName,{name:s,slot:n}):this._format("peqSlotControl",n)})}_profileName(e){let t=this._entity("peqBoost")?.attributes.names,n=typeof t=="object"&&t!==null&&Object.hasOwn(t,e)?t[e]:void 0;return typeof n=="string"?n.trim():void 0}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");if(y(e,"off"))return"Off";let t=N.filter(({kind:n})=>y(e,n));return this._crossfeedKind=t[0]?.kind??this._crossfeedKind,t.find(({role:n,value:s})=>y(this._value(n),s))?.name}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>_(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=this._entity("crossfeedTypeControl"),s=b(n)!==void 0,r=G(E(n,"options"),"off"),o=r===void 0?[]:[["Off",this._format("crossfeedTypeControl",r)]];for(let{name:l,role:d,value:p}of N){let h=this._presetOption(d,p);h!==void 0&&(!t||t.includes(l)||l===e)&&o.push([l,this._format(d,h)])}return this._renderList("crossfeed",a.crossfeed,s?o:[],e,s,this._crossfeedPending,l=>{this._chooseCrossfeed(l)})}_presetOption(e,t){return G(zt(this._entity(e),"options"),t)}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=b(this._entity("crossfeedTypeControl")),s=N.find(f=>f.name===e),r=G(E(n,"options"),s?.kind??"off");if(e===t||r===void 0||!s&&e!=="Off")return;let o=this._wantedCrossfeed!==void 0,l=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let d=!0;(n?.state!==r||o)&&(d=await this._call("crossfeedTypeControl","select_option",{option:r}));let p=this._wantedCrossfeed===e&&this._ids===l&&this._isLive(),h=s&&this._presetOption(s.role,s.value);d&&s&&h!==void 0&&p&&await this._call(s.role,"select_option",{option:h}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=N.filter(({name:n})=>e?.includes(n)).map(({kind:n})=>n);return t.includes(this._crossfeedKind)?this._crossfeedKind:t[0]??this._crossfeedKind}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,this._selectValue("crossfeedTypeControl",y(e,"off")?this._kind():"off")}_renderActions(){let e=Gt.filter(({role:t})=>this._has(t));return e.length===0?c:u`<div class="group actions">
                  <div class="label" aria-hidden="true">${a.actions.title}</div>
                  <div class="keys" role="group" aria-label=${a.actions.title}>
                      ${e.map(t=>this._renderAction(t))}
                  </div>
                  <p class="subtitle" id="actions-note" aria-live="polite">
                      ${this._actionsNote(e)}
                  </p>
              </div>`}_renderAction(e){let t=this._running?.action===e;return u`<button
            type="button"
            class="key ${e.role}"
            aria-describedby="actions-note"
            aria-busy=${t?"true":"false"}
            aria-disabled=${this._running&&!t?"true":"false"}
            ?disabled=${!tt(this._entity(e.role))}
            @click=${()=>{this._press(e)}}
        >
            <span class="key-name">${e.name}</span>
            <span class="key-label">${this._actionLabel(e)}</span>
        </button>`}_actionLabel(e){if(!("functionRole"in e))return a.actions.scene;let t=this._value(e.functionRole);return t===void 0?c:this._format(e.functionRole,t)}_actionsNote(e){if(this._running)return"functionRole"in this._running.action?a.actions.pressing:a.actions.recalling;if(this._value("controlState")==="available"){if(y(this._entity("outputMode")?.state,"dac"))return a.actions.dacMode;let t=e.filter(({role:n})=>!tt(this._entity(n)));if(t.length>0&&t.every(n=>"functionRole"in n))return a.actions.unknownFunction}return a.actions.hint}async _press(e){if(this._running||!tt(this._entity(e.role)))return;let t=this._running={action:e};this.requestUpdate(),await this._call(e.role,"press"),this._running===t&&(this._running=void 0),this.requestUpdate()}_toggleGain(){this._selectValue("gainControl",y(this._value("gainControl"),"high")?"low":"high")}};function tt(i){return i!==void 0&&i.state!=="unavailable"}function nt(i,e,t,n,s,r=_(n)){return u`<button
        type="button"
        role="switch"
        class="switch ${i}"
        aria-label=${e}
        title=${r?a.unconfirmed:e}
        aria-checked=${t?"true":"false"}
        aria-busy=${r?"true":"false"}
        ?disabled=${!n}
        @click=${s}
    >
        <span class="knob"></span>
    </button>`}function E(i,e){return i?.state==="unavailable"?void 0:zt(i,e)}function zt(i,e){let t=i?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function ke({peq_names:i}){if(i!==void 0){if(typeof i!="object"||i===null||Array.isArray(i))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(i)){if(!Ee.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function Pe(i){return{schema:[...i.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:Ee.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>Ee.includes(e.name)?e.name:i.computeLabel(e)}}var Oe=class extends ${getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return u`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRows()}`}};var Ft=120,ae=92,de=135,le=270,jt=46,j=class extends ${_turn;disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_renderDial(){let{range:e,shown:t,level:n,muted:s,pending:r,mute:o}=this._volumeView(),l=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),d=this._share(),[p,h]=ce(de+d*le,ae),f=r||_(o),v=A`
            ${Array.from({length:jt},(T,I)=>{let D=I/(jt-1),[ue,g]=ce(de+D*le,108),[W,V]=ce(de+D*le,I%5?112:116),Jt=e!==void 0&&D<=d;return A`<line class=${Jt?"tick lit":"tick"}
                    x1=${ue} y1=${g} x2=${W} y2=${V}></line>`})}
            <path class="arc" d=${Kt}></path>
            ${d>0?A`<path class="arc value" d=${Kt} pathLength="100"
                      stroke-dasharray="${d*100} 200"></path>`:c}
            ${e?A`<circle class="handle" cx=${p} cy=${h} r="11"></circle>
                      <circle class="grip" cx=${p} cy=${h} r="24"
                          @pointerdown=${this._startTurn}></circle>`:c}`,m=u`<svg viewBox="0 0 240 240" aria-hidden="true">${v}</svg>`;return u`<div class="dial ${e?"":"fixed"}" role="group" aria-label=${a.volume}>
            ${e&&t!==void 0?u`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${a.volume}
                      aria-valuemin=${e.min}
                      aria-valuemax=${l}
                      aria-valuenow=${t}
                      aria-valuetext=${n}
                      aria-busy=${r?"true":"false"}
                      @keydown=${this._turnByKey}
                      @keyup=${this._releaseTurnKey}
                      @blur=${this._leaveDial}
                  >
                      ${m}
                  </div>`:m}
            <div class="readout">
                <div
                    class="level ${s||t===void 0?"words":""}"
                    aria-live=${this._drag?"off":"polite"}
                    aria-busy=${f?"true":"false"}
                    title=${f?a.unconfirmed:c}
                >
                    ${s?a.muted:n}
                </div>
                <div class="caption">
                    ${s?u`<span class="muted-level">${n}</span>`:this._muteUnknown?u`<span class="muted-level">${a.muteUnknown}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),s=this._angleOf(e);if(this._turn||!t||n===void 0||s===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let r=Math.max(t.ceiling,n),o=r>t.min?(n-t.min)/(r-t.min):0;this._turn={pointer:e.pointerId,angle:s,position:o},this._takeHold(),this._drag={value:n,top:r,range:t,start:this._drag?.start??n},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let s=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||s===void 0)return;let r=(s-t.angle+540)%360-180;if(Math.abs(r)>90)return;t.angle=s,t.position+=r/le;let{range:o,top:l}=n,d=Math.min(1,Math.max(0,t.position)),p=se(o,o.min+d*(l-o.min)+o.step/2);this._drag={...n,value:p}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),s=e.clientY-(t.top+t.height/2);return Math.hypot(n,s)<t.width*.12?void 0:Math.atan2(s,n)*180/Math.PI}_turnByKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:s}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||s===void 0))return;if(!this._drag){if(e.repeat)return;this._takeHold()}let r=t>0?1:-1,o=s;for(let h=0;h<Math.abs(t);h++)o=F(n,o,r)??o;let l=this._drag?.range??n,d=this._drag?.top??Math.max(n.ceiling,s),p=this._drag?.start??s;this._drag={value:o,top:d,range:l,start:p}}_releaseTurnKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}};function ce(i,e){let t=i*Math.PI/180,n=s=>Math.round(s*100)/100;return[n(Ft+e*Math.cos(t)),n(Ft+e*Math.sin(t))]}var Kt=(()=>{let[i,e]=ce(de,ae),[t,n]=ce(de+le,ae);return`M${i} ${e}A${ae} ${ae} 0 1 1 ${t} ${n}`})();var Le=class extends j{getCardSize(){return 7}getGridOptions(){return{columns:12,min_columns:6}}renderContent(e){return u`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}`}};var Sn=Object.keys(a.choiceGroups),qe=class extends j{roles=[...U,...Re,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","brightnessControl","themeControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];_wantedChoices={};static getConfigForm(){return Pe(super.getConfigForm())}checkConfig(e){ke(e)}getCardSize(){return 16}getGridOptions(){return{columns:12,min_columns:9}}_findEntities(){super._findEntities(),this._wantedChoices={}}renderContent(e){return u`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input",a.input)} ${this._renderTiles("output",a.output)}
            ${this._renderSound()} ${this._renderActions()} ${this._renderDisplay()}
            ${this._renderAvailableChoices()}`}_renderTiles(e,t){return u`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("tiles",t,this._routes(e))}
        </div>`}_renderSound(){let e=this._value("crossfeedTypeControl"),t=this._value("gainControl"),n=[this._has("peqControl")?u`<div class="panel peq-panel">
                      <span class="panel-label">${a.peq}</span>
                      ${this._renderSwitch("peqControl",a.peq)}
                  </div>`:c,this._has("peqSlotControl")?u`<div class="panel stacked">
                      <span class="panel-label">${a.preset}</span>
                      ${this._renderPeqList(a.preset)}
                  </div>`:c].filter(r=>r!==c),s=[this._has("gainControl")?u`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${y(t,"high")?"high":""}`)}
                  </div>`:c,this._has("crossfeedTypeControl")?u`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${nt("crossfeed",a.crossfeed,e!==void 0&&!y(e,"off"),e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:c,this._has("filterControl")?u`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:c].filter(r=>r!==c);return n.length+s.length===0?c:u`<div class="group sound">
                  <div class="label">${a.sound}</div>
                  ${n.length?u`<div class="panels two">${n}</div>`:c}
                  ${s.length?u`<div class="panels three">${s}</div>`:c}
              </div>`}_renderDisplay(){if(!this._has("brightnessControl"))return c;let e=this._value("themeControl");return u`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${a.display}</div>
                ${e?u`<div class="subtitle">${R(a.theme,{name:this._format("themeControl",e)})}</div>`:c}
            </div>
            ${this._renderChoices("segments",a.brightness,this._optionChoices("brightnessControl"))}
        </div>`}_renderAvailableChoices(){let e=Sn.filter(t=>this._has(t));return e.length===0?c:u`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${a.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${a.choicesHint}</p>
                  ${e.map(t=>this._renderChoiceGroup(t))}
              </details>`}_renderChoiceGroup(e){let t=this._isLive()?this._entity(e):void 0,n=this._wantedChoices[e]??E(t,"enabled"),s=E(t,"choices")??[],r=n!==void 0&&this._choicesUsable,o=this._present(e),l=s.map(p=>{let h=n?.includes(p)??!1,f=h&&p===o;return{label:p,active:h,pending:this._wantedChoices[e]!==void 0,usable:r&&!f,...f?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,p,!h)}}}),d=a.choiceGroups[e];return u`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${d}</div>
            ${this._renderChoices("pills",d,l)}
        </div>`}get _choicesUsable(){return!this._has("controlState")||this._value("controlState")==="available"}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let s=this._crossfeed();return N.some(r=>r.name===s)?s:void 0}let n=this._value(t[e]);return n===void 0?void 0:Ce(n)}async _setChoice(e,t,n){let s=this._isLive()?this._entity(e):void 0,r=this._wantedChoices[e]??E(s,"enabled"),o=E(s,"choices"),l=this._ids[e],d=!n&&t===this._present(e);if(!r||!o||l===void 0||d||!this._choicesUsable)return;let p=this._wantedChoices,h=o.filter(f=>f===t?n:r.includes(f));p[e]=h,this.requestUpdate();try{await this.hass?.callService("topping_ble","set_enabled_choices",{choices:h},{entity_id:l})}catch{}p[e]===h&&delete p[e],this.requestUpdate()}};function it(i){if(typeof i!="object"||i===null)return;let{gain_enabled:e,gain_db:t,filters:n}=i;if(typeof e!="boolean"||!Array.isArray(n)||e&&!Me(t))return;let s={gain:e?t:0,filters:[]};for(let r of n){if(r?.enabled===!1)continue;let{enabled:o,type:l,gain_db:d,frequency_hz:p,q:h}=r??{};if(o!==!0||l!=="Peaking"&&l!=="Low shelf"&&l!=="High shelf"||!Me(d)||!Me(p)||!Me(h)||p<=0||h<=0)return;s.filters.push({type:l,gain:d,frequency:p,q:h})}return s}function Me(i){return typeof i=="number"&&Number.isFinite(i)}function Rn(i,e){return i.filters.reduce((t,n)=>t+kn(n,e),i.gain)}function kn({type:i,gain:e,frequency:t,q:n},s){let r=10**(e/40),o=s/t,l=o*o,d,p;if(i==="Peaking")d=[1-l,o*r/n],p=[1-l,o/(r*n)];else{let f=Math.sqrt(r)/n*o,v=[r-l,f],m=[1-r*l,f];[d,p]=i==="Low shelf"?[v,m]:[m,v]}let h=Math.hypot(...d)/Math.hypot(...p);return 20*Math.log10(h*(i==="Peaking"?1:r))}function Wt(i,e){return Array.from({length:e},(t,n)=>Rn(i,20*(2e4/20)**(n/(e-1))))}function Qt(i,e){return JSON.stringify(i)===JSON.stringify(e)}var K=240,k=84,Xt=121,Zt=[[20,20,""],[100,100,""],[1e3,1,"k"],[1e4,10,"k"]],He=class extends ${roles=[...U,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return Pe(super.getConfigForm())}checkConfig(e){ke(e)}getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return u`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderSegments("input",a.input)}
            ${this._renderSegments("output",a.output)} ${this._renderTuning()}`}_renderSegments(e,t){return u`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("segments",t,this._routes(e))}
        </div>`}_renderTuning(){let e=this._has("peqSlotControl"),t=this._has("peqControl"),n=this._renderCurve(),s=[this._renderGainChip(),this._renderCrossfeedChip()];return!e&&!t&&n===c&&s.every(r=>r===c)?c:u`<div class="group tuning">
            <div class="label">${a.tuning}</div>
            ${e||t||n!==c?u`<div class="peq">
                      ${e||t?u`<div class="field">
                                <div class="field-head">
                                    <span>${e?a.peqProfile:a.peq}</span>
                                    ${t?this._renderSwitch("peqControl",a.peq):c}
                                </div>
                                ${e?this._renderPeqList(a.peqProfile):c}
                            </div>`:c}
                      ${n}
                  </div>`:c}
            ${s.some(r=>r!==c)?u`<div class="chips">${s}</div>`:c}
        </div>`}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,y(e??this._value("gain"),"high"),e!==void 0,_(this._entity("gainControl")),()=>this._toggleGain()):c}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&!y(e,"off"),e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):c}_renderChip(e,t,n,s,r,o,l){return u`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${s?"true":"false"}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:c}
            ?disabled=${!r}
            @click=${l}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(){let e=this._entity("peqBoost")?.attributes,t=it(e?.left),n=it(e?.right);if(!t||!n)return c;let s=this._entity("peqControl")?.state==="off",l=(s?[{gain:0,filters:[]}]:Qt(t,n)?[t]:[t,n]).map(g=>Wt(g,Xt)),d=l.flat(),p=Math.max(...d),h=Math.min(...d),f=Math.max(6,Math.ceil(Math.max(p,-h)/3)*3),v=g=>k/2-g/f*(k/2-6),m=g=>Math.log10(g/20)/3*K,T=g=>we(g,void 0,this.hass?.locale),I=g=>ie(g,0,0,this.hass?.locale),D=g=>g.map((W,V)=>`${V?"L":"M"}${(V/(Xt-1)*K).toFixed(1)} ${v(W).toFixed(1)}`).join(""),ue=D(l[0]);return u`<figure class="curve ${s?"dimmed":""}">
            <svg
                viewBox="0 0 ${K} ${k}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${s?`${a.curve}: ${a.off}`:R(a.curveOf,{highest:T(p),lowest:T(h)})}
            >
                ${Zt.slice(1).map(([g])=>A`<line class="grid" x1=${m(g)} x2=${m(g)} y1="0" y2=${k}></line>`)}
                <line class="grid" x1="0" x2=${K} y1=${k/2} y2=${k/2}></line>
                <path class="area" d="${ue}L${K} ${k/2}L0 ${k/2}Z"></path>
                ${l[1]?A`<path class="line second" d=${D(l[1])}></path>`:c}
                <path class="line" d=${ue}></path>
            </svg>
            <span class="scale top" aria-hidden="true">+${I(f)}</span>
            <span class="scale bottom" aria-hidden="true">${I(-f)} dB</span>
            <figcaption aria-hidden="true">
                ${Zt.map(([g,W,V])=>u`<span style="--at: ${m(g)/K}">${I(W)}${V}</span>`)}
            </figcaption>
        </figure>`}};var Ne=class extends ${roles=[...U,...Re];getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:6}}renderContent(e){return u`${this._renderHeader(e)}
            <div class="pad" role="group" aria-label=${a.volume}>
                ${this._renderLevel()} ${this._renderSteps()}
            </div>
            ${this._renderRows()}
            ${this._renderActions()}`}};var st=class extends ${getCardSize(){return 5}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return u`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>${this._renderBar()}</div>
            ${this._renderSteps()}
            <div class="routes">
                ${this._renderRoute("input",a.input)}
                ${this._renderRoute("output",a.output)}
            </div>`}_renderRoute(e,t){return u`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderRouteList(e,t)}
        </div>`}};for(let[i,e,t]of[["topping-ble-card",st,"card"],["topping-ble-compact-card",Oe,"compactCard"],["topping-ble-medium-card",He,"mediumCard"],["topping-ble-expanded-card",qe,"expandedCard"],["topping-ble-dial-card",Le,"dialCard"],["topping-ble-remote-card",Ne,"remoteCard"]])customElements.get(i)||(customElements.define(i,e),window.customCards??=[],window.customCards.push({type:i,get name(){return a[t].name},get description(){return a[t].description},documentationURL:"https://github.com/RoniSeppala/ha-topping-ble",preview:!0}));var Yt=()=>ne(document.documentElement.lang);new MutationObserver(Yt).observe(document.documentElement,{attributeFilter:["lang"]});Yt();export{st as ToppingBleCard};
/*! Bundled license information:

@lit/reactive-element/css-tag.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/reactive-element.js:
lit-html/lit-html.js:
lit-element/lit-element.js:
lit-html/directive.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/is-server.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directive-helpers.js:
lit-html/directives/live.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
