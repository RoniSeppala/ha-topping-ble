/* Generated from frontend/ by npm run build. Do not edit. */
var L=globalThis,D=L.ShadowRoot&&(L.ShadyCSS===void 0||L.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,J=Symbol(),me=new WeakMap,P=class{constructor(e,t,i){if(this._$cssResult$=!0,i!==J)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(D&&e===void 0){let i=t!==void 0&&t.length===1;i&&(e=me.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&me.set(t,e))}return e}toString(){return this.cssText}},fe=s=>new P(typeof s=="string"?s:s+"",void 0,J),X=(s,...e)=>{let t=s.length===1?s[0]:e.reduce((i,n,r)=>i+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(n)+s[r+1],s[0]);return new P(t,s,J)},_e=(s,e)=>{if(D)s.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let i=document.createElement("style"),n=L.litNonce;n!==void 0&&i.setAttribute("nonce",n),i.textContent=t.cssText,s.appendChild(i)}},Q=D?s=>s:s=>s instanceof CSSStyleSheet?(e=>{let t="";for(let i of e.cssRules)t+=i.cssText;return fe(t)})(s):s;var{is:We,defineProperty:Ke,getOwnPropertyDescriptor:Ye,getOwnPropertyNames:Je,getOwnPropertySymbols:Xe,getPrototypeOf:Qe}=Object,I=globalThis,ve=I.trustedTypes,Ze=ve?ve.emptyScript:"",et=I.reactiveElementPolyfillSupport,O=(s,e)=>s,Z={toAttribute(s,e){switch(e){case Boolean:s=s?Ze:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,e){let t=s;switch(e){case Boolean:t=s!==null;break;case Number:t=s===null?null:Number(s);break;case Object:case Array:try{t=JSON.parse(s)}catch{t=null}}return t}},$e=(s,e)=>!We(s,e),ge={attribute:!0,type:String,converter:Z,reflect:!1,useDefault:!1,hasChanged:$e};Symbol.metadata??=Symbol("metadata"),I.litPropertyMetadata??=new WeakMap;var g=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=ge){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let i=Symbol(),n=this.getPropertyDescriptor(e,i,t);n!==void 0&&Ke(this.prototype,e,n)}}static getPropertyDescriptor(e,t,i){let{get:n,set:r}=Ye(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:n,set(o){let l=n?.call(this);r?.call(this,o),this.requestUpdate(e,l,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??ge}static _$Ei(){if(this.hasOwnProperty(O("elementProperties")))return;let e=Qe(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(O("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(O("properties"))){let t=this.properties,i=[...Je(t),...Xe(t)];for(let n of i)this.createProperty(n,t[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[i,n]of t)this.elementProperties.set(i,n)}this._$Eh=new Map;for(let[t,i]of this.elementProperties){let n=this._$Eu(t,i);n!==void 0&&this._$Eh.set(n,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let i=new Set(e.flat(1/0).reverse());for(let n of i)t.unshift(Q(n))}else e!==void 0&&t.push(Q(e));return t}static _$Eu(e,t){let i=t.attribute;return i===!1?void 0:typeof i=="string"?i:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let i of t.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return _e(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,i){this._$AK(e,i)}_$ET(e,t){let i=this.constructor.elementProperties.get(e),n=this.constructor._$Eu(e,i);if(n!==void 0&&i.reflect===!0){let r=(i.converter?.toAttribute!==void 0?i.converter:Z).toAttribute(t,i.type);this._$Em=e,r==null?this.removeAttribute(n):this.setAttribute(n,r),this._$Em=null}}_$AK(e,t){let i=this.constructor,n=i._$Eh.get(e);if(n!==void 0&&this._$Em!==n){let r=i.getPropertyOptions(n),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:Z;this._$Em=n;let l=o.fromAttribute(t,r.type);this[n]=l??this._$Ej?.get(n)??l,this._$Em=null}}requestUpdate(e,t,i,n=!1,r){if(e!==void 0){let o=this.constructor;if(n===!1&&(r=this[e]),i??=o.getPropertyOptions(e),!((i.hasChanged??$e)(r,t)||i.useDefault&&i.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,i))))return;this.C(e,t,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:i,reflect:n,wrapped:r},o){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),r!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||i||(t=void 0),this._$AL.set(e,t)),n===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[n,r]of this._$Ep)this[n]=r;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[n,r]of i){let{wrapped:o}=r,l=this[n];o!==!0||this._$AL.has(n)||l===void 0||this.C(n,void 0,r,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(t)):this._$EM()}catch(i){throw e=!1,this._$EM(),i}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};g.elementStyles=[],g.shadowRootOptions={mode:"open"},g[O("elementProperties")]=new Map,g[O("finalized")]=new Map,et?.({ReactiveElement:g}),(I.reactiveElementVersions??=[]).push("2.1.2");var te=globalThis,ye=s=>s,V=te.trustedTypes,be=V?V.createPolicy("lit-html",{createHTML:s=>s}):void 0,ie="$lit$",$=`lit$${Math.random().toFixed(9).slice(2)}$`,se="?"+$,tt=`<${se}>`,w=document,U=()=>w.createComment(""),k=s=>s===null||typeof s!="object"&&typeof s!="function",ne=Array.isArray,Ce=s=>ne(s)||typeof s?.[Symbol.iterator]=="function",ee=`[ 	
\f\r]`,H=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Ae=/-->/g,Ee=/>/g,A=RegExp(`>|${ee}(?:([^\\s"'>=/]+)(${ee}*=${ee}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),we=/'/g,xe=/"/g,Te=/^(?:script|style|textarea|title)$/i,re=s=>(e,...t)=>({_$litType$:s,strings:e,values:t}),m=re(1),ft=re(2),_t=re(3),f=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),Se=new WeakMap,E=w.createTreeWalker(w,129);function Re(s,e){if(!ne(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return be!==void 0?be.createHTML(e):e}var Pe=(s,e)=>{let t=s.length-1,i=[],n,r=e===2?"<svg>":e===3?"<math>":"",o=H;for(let l=0;l<t;l++){let a=s[l],h,p,u=-1,v=0;for(;v<a.length&&(o.lastIndex=v,p=o.exec(a),p!==null);)v=o.lastIndex,o===H?p[1]==="!--"?o=Ae:p[1]!==void 0?o=Ee:p[2]!==void 0?(Te.test(p[2])&&(n=RegExp("</"+p[2],"g")),o=A):p[3]!==void 0&&(o=A):o===A?p[0]===">"?(o=n??H,u=-1):p[1]===void 0?u=-2:(u=o.lastIndex-p[2].length,h=p[1],o=p[3]===void 0?A:p[3]==='"'?xe:we):o===xe||o===we?o=A:o===Ae||o===Ee?o=H:(o=A,n=void 0);let y=o===A&&s[l+1].startsWith("/>")?" ":"";r+=o===H?a+tt:u>=0?(i.push(h),a.slice(0,u)+ie+a.slice(u)+$+y):a+$+(u===-2?l:y)}return[Re(s,r+(s[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),i]},M=class s{constructor({strings:e,_$litType$:t},i){let n;this.parts=[];let r=0,o=0,l=e.length-1,a=this.parts,[h,p]=Pe(e,t);if(this.el=s.createElement(h,i),E.currentNode=this.el.content,t===2||t===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(n=E.nextNode())!==null&&a.length<l;){if(n.nodeType===1){if(n.hasAttributes())for(let u of n.getAttributeNames())if(u.endsWith(ie)){let v=p[o++],y=n.getAttribute(u).split($),N=/([.?@])?(.*)/.exec(v);a.push({type:1,index:r,name:N[2],strings:y,ctor:N[1]==="."?B:N[1]==="?"?j:N[1]==="@"?z:S}),n.removeAttribute(u)}else u.startsWith($)&&(a.push({type:6,index:r}),n.removeAttribute(u));if(Te.test(n.tagName)){let u=n.textContent.split($),v=u.length-1;if(v>0){n.textContent=V?V.emptyScript:"";for(let y=0;y<v;y++)n.append(u[y],U()),E.nextNode(),a.push({type:2,index:++r});n.append(u[v],U())}}}else if(n.nodeType===8)if(n.data===se)a.push({type:2,index:r});else{let u=-1;for(;(u=n.data.indexOf($,u+1))!==-1;)a.push({type:7,index:r}),u+=$.length-1}r++}}static createElement(e,t){let i=w.createElement("template");return i.innerHTML=e,i}};function x(s,e,t=s,i){if(e===f)return e;let n=i!==void 0?t._$Co?.[i]:t._$Cl,r=k(e)?void 0:e._$litDirective$;return n?.constructor!==r&&(n?._$AO?.(!1),r===void 0?n=void 0:(n=new r(s),n._$AT(s,t,i)),i!==void 0?(t._$Co??=[])[i]=n:t._$Cl=n),n!==void 0&&(e=x(s,n._$AS(s,e.values),n,i)),e}var q=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:i}=this._$AD,n=(e?.creationScope??w).importNode(t,!0);E.currentNode=n;let r=E.nextNode(),o=0,l=0,a=i[0];for(;a!==void 0;){if(o===a.index){let h;a.type===2?h=new T(r,r.nextSibling,this,e):a.type===1?h=new a.ctor(r,a.name,a.strings,this,e):a.type===6&&(h=new G(r,this,e)),this._$AV.push(h),a=i[++l]}o!==a?.index&&(r=E.nextNode(),o++)}return E.currentNode=w,n}p(e){let t=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(e,i,t),t+=i.strings.length-2):i._$AI(e[t])),t++}},T=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,i,n){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=i,this.options=n,this._$Cv=n?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=x(this,e,t),k(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==f&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Ce(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&k(this._$AH)?this._$AA.nextSibling.data=e:this.T(w.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:i}=e,n=typeof i=="number"?this._$AC(e):(i.el===void 0&&(i.el=M.createElement(Re(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===n)this._$AH.p(t);else{let r=new q(n,this),o=r.u(this.options);r.p(t),this.T(o),this._$AH=r}}_$AC(e){let t=Se.get(e.strings);return t===void 0&&Se.set(e.strings,t=new M(e)),t}k(e){ne(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,i,n=0;for(let r of e)n===t.length?t.push(i=new s(this.O(U()),this.O(U()),this,this.options)):i=t[n],i._$AI(r),n++;n<t.length&&(this._$AR(i&&i._$AB.nextSibling,n),t.length=n)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let i=ye(e).nextSibling;ye(e).remove(),e=i}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},S=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,i,n,r){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=n,this.options=r,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=c}_$AI(e,t=this,i,n){let r=this.strings,o=!1;if(r===void 0)e=x(this,e,t,0),o=!k(e)||e!==this._$AH&&e!==f,o&&(this._$AH=e);else{let l=e,a,h;for(e=r[0],a=0;a<r.length-1;a++)h=x(this,l[i+a],t,a),h===f&&(h=this._$AH[a]),o||=!k(h)||h!==this._$AH[a],h===c?e=c:e!==c&&(e+=(h??"")+r[a+1]),this._$AH[a]=h}o&&!n&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},B=class extends S{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},j=class extends S{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},z=class extends S{constructor(e,t,i,n,r){super(e,t,i,n,r),this.type=5}_$AI(e,t=this){if((e=x(this,e,t,0)??c)===f)return;let i=this._$AH,n=e===c&&i!==c||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,r=e!==c&&(i===c||n);n&&this.element.removeEventListener(this.name,this,i),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},G=class{constructor(e,t,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){x(this,e)}},Oe={M:ie,P:$,A:se,C:1,L:Pe,R:q,D:Ce,V:x,I:T,H:S,N:j,U:z,B,F:G},it=te.litHtmlPolyfillSupport;it?.(M,T),(te.litHtmlVersions??=[]).push("3.3.3");var He=(s,e,t)=>{let i=t?.renderBefore??e,n=i._$litPart$;if(n===void 0){let r=t?.renderBefore??null;i._$litPart$=n=new T(e.insertBefore(U(),r),r,void 0,t??{})}return n._$AI(s),n};var oe=globalThis,b=class extends g{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=He(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return f}};b._$litElement$=!0,b.finalized=!0,oe.litElementHydrateSupport?.({LitElement:b});var st=oe.litElementPolyfillSupport;st?.({LitElement:b});(oe.litElementVersions??=[]).push("4.2.2");var C={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Ue=s=>(...e)=>({_$litDirective$:s,values:e}),F=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,i){this._$Ct=e,this._$AM=t,this._$Ci=i}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:Ot}=Oe;var ke=s=>s.strings===void 0;var nt={},Me=(s,e=nt)=>s._$AH=e;var ae=Ue(class extends F{constructor(s){if(super(s),s.type!==C.PROPERTY&&s.type!==C.ATTRIBUTE&&s.type!==C.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!ke(s))throw Error("`live` bindings can only contain a single expression")}render(s){return s}update(s,[e]){if(e===f||e===c)return e;let t=s.element,i=s.name;if(s.type===C.PROPERTY){if(e===t[i])return f}else if(s.type===C.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(i))return f}else if(s.type===C.ATTRIBUTE&&t.getAttribute(i)===e+"")return f;return Me(s),e}});var Ne="topping_ble",rt={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state"};function Le(s){return s.endsWith("Control")}var ot=new Map(Object.entries(rt).map(([s,e])=>[e,s]));function De(s,e){let t={};for(let i of Object.values(s)){if(i?.device_id!==e||i.platform!==Ne)continue;let n=i.entity_id.split(".",1)[0],r=ot.get(`${n}.${i.translation_key}`);r&&(t[r]??=i.entity_id)}return t}function Ie(s){return Object.values(s).find(e=>e?.platform===Ne&&e.device_id)?.device_id}function _(s){return s&&!["unavailable","unknown",""].includes(s.state)?s:void 0}function R(s){return s?.attributes.pending===!0}var d={defaultName:"TOPPING DX5 II",unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOn:"On",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",form:{device_id:"Device",name:"Name"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Enable device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control is not supported with the firmware of this device.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:s=>`Control is not supported with the present settings of the device: ${s}`};function Ve(s,e,t){let i=e!==void 0&&Number.isInteger(e)&&Number.isInteger(s)?0:1,n={minimumFractionDigits:i,maximumFractionDigits:i},r;try{r=new Intl.NumberFormat(t,n).format(s)}catch{r=new Intl.NumberFormat("en-GB",n).format(s)}return`${r.replace("-","−")} dB`}function W(s){return typeof s=="number"&&Number.isFinite(s)?s:void 0}function K(s){return s!==void 0&&/^-?\d+(\.\d+)?$/.test(s)?Number(s)+0:void 0}function le(s){let e=W(s?.attributes.step);return e!==void 0&&e>0?e:void 0}function qe(s,e,t){let i=Math.floor((s-e)/t+1e-6);return Math.round((e+i*t)*1e6)/1e6+0}function Y(s){let e=K(s?.state),t=W(s?.attributes.min),i=W(s?.attributes.max),n=le(s);if(e===void 0||t===void 0||i===void 0||n===void 0)return;let r=W(s?.attributes.effective_maximum_db),o=qe(Math.min(i,r??e),t,n);return o<t?void 0:{min:t,step:n,ceiling:o,level:e,limited:r!==void 0}}function de(s,e){let t=qe(e,s.min,s.step);return Math.max(s.min,Math.min(t,s.ceiling))}function ce(s,e,t){let i=de(s,e+t*s.step);return(i-e)*t>0?i:void 0}var Be=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function je(s){let e=_(s("controlState")),t=e?.state;if(e&&t!=="available"){let n=e.attributes.detail;return t==="unsupported_setting"&&typeof n=="string"&&n?d.unsupportedSetting(n):Object.hasOwn(d.controlState,t??"")?d.controlState[t??""]:d.notice.unknownState}if(!e&&!Be.some(n=>_(s(n))))return d.notice.unreachable;let i=Y(_(s("volumeControl")));if(s("volumeControl")&&!i){if(_(s("outputMode"))?.state==="DAC")return d.notice.fixedVolume;if((_(s("muteControl"))??s("mute"))?.state==="on")return d.notice.muted}return Be.some(n=>s(n)&&!_(s(n)))?(_(s("powerControl"))??s("power"))?.state==="off"?d.controlState.standby:d.notice.unavailable:s("volumeControl")&&!i?d.notice.unavailable:i&&!i.limited?d.notice.noLimit:void 0}var ze=X`
    :host {
        --accent: var(--primary-color, #03a9f4);
        --text: var(--primary-text-color, #212121);
        --text-secondary: var(--secondary-text-color, #727272);
        --line: var(--divider-color, #e0e0e0);
        --surface: var(--ha-card-background, var(--card-background-color, #fff));
        --mdc-icon-size: 24px;
        display: block;
    }

    .content {
        padding: 16px;
        color: var(--text);
    }

    .row {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .grow {
        flex: 1;
        min-width: 0;
    }

    .name {
        margin: 0;
        font-size: 16px;
        font-weight: 500;
        line-height: 24px;
        overflow-wrap: anywhere;
    }

    .secondary {
        color: var(--text-secondary);
        font-size: 14px;
        line-height: 20px;
    }

    .unconfirmed {
        margin-inline-start: 4px;
        font-size: 12px;
        font-style: italic;
        line-height: 1;
        white-space: nowrap;
    }

    .volume,
    .routes {
        margin-top: 16px;
    }

    .level {
        font-size: 32px;
        font-variant-numeric: tabular-nums;
        line-height: 40px;
    }

    .level ha-icon {
        --mdc-icon-size: 32px;
        margin-inline-end: 8px;
        vertical-align: top;
    }

    .slider {
        margin-top: 8px;
    }

    .routes {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
        gap: 12px;
    }

    .value {
        font-size: 16px;
        line-height: 24px;
        overflow-wrap: anywhere;
    }

    .notice p {
        margin: 16px 0 0;
        padding: 8px 12px;
        border-inline-start: 4px solid var(--warning-color, #ffa600);
        font-size: 14px;
        line-height: 20px;
        overflow-wrap: anywhere;
    }

    .hint {
        margin: 8px 0 0;
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    button {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 44px;
        height: 44px;
        padding: 0;
        border: 1px solid var(--line);
        border-radius: 50%;
        background: transparent;
        color: var(--text);
        cursor: pointer;
        touch-action: manipulation;
    }

    button[aria-pressed="true"] {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--surface);
    }

    button[aria-disabled="true"] {
        opacity: 0.4;
        cursor: default;
    }

    [aria-busy="true"]:is(button, select) {
        border-style: dashed;
        border-color: var(--text-secondary);
    }

    :is(button, select, input):focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    select {
        box-sizing: border-box;
        width: 100%;
        height: 44px;
        margin-top: 4px;
        padding: 0 8px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--surface);
        color: var(--text);
        font: inherit;
        font-size: 16px;
        text-overflow: ellipsis;
        cursor: pointer;
    }

    option {
        background: var(--card-background-color, #fff);
        color: var(--text);
    }

    input {
        appearance: none;
        width: 100%;
        min-width: 0;
        height: 44px;
        margin: 0;
        border-radius: 8px;
        background: transparent;
        cursor: pointer;
        /* Scrolling the page over the slider must not change the volume. */
        touch-action: pan-y;
    }

    input::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: var(--line);
    }

    input::-moz-range-track {
        height: 6px;
        border-radius: 3px;
        background: var(--line);
    }

    input::-webkit-slider-thumb {
        appearance: none;
        width: 24px;
        height: 24px;
        margin-top: -9px;
        border: none;
        border-radius: 50%;
        background: var(--accent);
    }

    input::-moz-range-thumb {
        width: 24px;
        height: 24px;
        border: none;
        border-radius: 50%;
        background: var(--accent);
    }
`;var ue="topping-ble-card",at=100,pe=class extends b{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};static styles=ze;_hass;_ids={};_seen=[];_staleStates;_requested={};_request;_ignoreSlider=!1;_releaseTimer;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>d.form[e.name]}}static getStubConfig(e){let t=Ie(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this._forgetVolume(),this._config=e,this._findEntities()}getCardSize(){return 6}getGridOptions(){return{columns:12,min_columns:9}}get hass(){return this._hass}set hass(e){let t=this._hass,i=this._isLive();this._hass=e,e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let n=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(i===this._isLive()&&t?.locale?.language===e?.locale?.language&&(!n||t?.devices[n]===e?.devices[n])&&Object.values(this._ids).every((r,o)=>this._seen[o]===e?.states[r]))return;this._seen=Object.values(this._ids).map(r=>e?.states[r]),this._checkVolume(),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._forgetVolume()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?De(this._hass.entities,e):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(Le(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}async _call(e,t,i={}){let n=this._ids[e];if(n===void 0||!this._hass)return!1;let r=n.split(".",1)[0];try{return await this._hass.callService(r,t,i,{entity_id:n}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _select(e,t){let i=t.target.value,n=this._entity(e),r=n?.state,o=i!==r||i!==(this._requested[e]??r);if(!Fe(n)?.includes(i)||!o){this.requestUpdate();return}let l=this._requested;l[e]=i,await this._call(e,"select_option",{option:i}),l[e]===i&&delete l[e]}_volume(){return Y(_(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._drag;t&&(!e||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let i=this._request;if(i&&e?.level!==i.level){let n=e?i.targets.indexOf(e.level):-1;e&&n>=0?(i.level=e.level,i.targets.splice(0,n)):this._request=void 0}}_forgetVolume(){this._drag&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),window.removeEventListener("pointerup",this._endGesture),this._drag=void 0,this._ignoreSlider=!0,this.requestUpdate()}async _setVolume(e,t){let i=this._request??={level:e.level,targets:[],target:t,calls:0};i.targets.push(t),i.target=t;let n=++i.calls;this.requestUpdate();let r=await this._call("volumeControl","set_value",{value:t});this._request===i&&(!r||n===i.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),i=t&&ce(t,this._request?.target??t.level,e);t&&i!==void 0&&this._setVolume(t,i)}_startGesture(e){clearTimeout(this._releaseTimer),this._ignoreSlider=!1,e.type==="pointerdown"&&(this._drag=void 0,window.addEventListener("pointerup",this._endGesture,{once:!0}))}_endGesture=()=>{clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>{this._drag=void 0},at)};_dragVolume(e){let t=e.target,i=this._volume(),n=K(t.value);if(this._ignoreSlider||!i||n===void 0){this.requestUpdate();return}this._drag=this._drag?{...this._drag,value:n}:{value:n,top:Number(t.max),range:i}}_releaseVolume(){let e=this._drag;this._drag=void 0,this._ignoreSlider=!1,this.requestUpdate();let t=this._volume();if(!e||!t)return;let i=this._request?.target??t.level,n=de(t,e.value);e.value!==i&&n!==i&&this._setVolume(t,n)}render(){let e=this._hass,t=this._config;if(!e||!t)return c;let i=t.device_id?e.devices[t.device_id]:void 0,n=t.name||i?.name_by_user||i?.name||d.defaultName;if(Object.keys(this._ids).length===0)return m`<ha-card>
                <div class="content">
                    <h2 class="name">${n}</h2>
                    <p class="hint secondary">
                        ${t.device_id?d.hint.notFound:d.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let r=this._isLive()?je(o=>this._entity(o)):d.notice.disconnected;return m`<ha-card>
            <div class="content" @keydown=${lt}>
                ${this._renderHeader(n)} ${this._renderVolume()}
                <div class="routes">
                    ${this._renderRoute("input",d.input)}
                    ${this._renderRoute("output",d.output)}
                </div>
                <div class="notice" role="status" aria-live="polite">
                    ${r?m`<p>${r}</p>`:c}
                </div>
            </div>
        </ha-card>`}_renderHeader(e){let t=Ge(this._entity("powerControl")),i=(t??this._entity("power"))?.state,n=i==="on"?d.powerOn:i==="off"?d.powerOff:d.unknown;return m`<div class="row">
            <div class="grow">
                <h2 class="name">${e}</h2>
                <div class="status secondary">
                    <span class="visually-hidden">${d.power}: </span>${n}
                    ${he(R(t))}
                </div>
            </div>
            ${t?this._renderToggle("powerControl",t,d.power,"mdi:power"):c}
        </div>`}_renderToggle(e,t,i,n){return m`<button
            type="button"
            class=${e}
            aria-label=${i}
            title=${i}
            aria-pressed=${t.state==="on"?"true":"false"}
            aria-busy=${R(t)?"true":"false"}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${n} aria-hidden="true"></ha-icon>
        </button>`}_renderVolume(){let e=this._entity("volumeControl"),t=this._volume(),i=t?this._drag?.value??this._request?.target??t.level:K(this._entity("volume")?.state),n=i===void 0?d.unknown:Ve(i,le(e),this._hass?.locale?.language),r=Ge(this._entity("muteControl")),o=(r??this._entity("mute"))?.state,l=o==="on",a=t!==void 0&&(this._request!==void 0||R(e));return m`<div class="volume" role="group" aria-label=${d.volume}>
            <div class="row">
                <div class="grow">
                    <div class="secondary">
                        ${d.volume}${l?m` <span class="muted-level">${n}</span>`:c}
                        ${he(a||R(r))}
                    </div>
                    <div class="level" aria-live=${this._drag?"off":"polite"}>${l?m`<ha-icon icon="mdi:volume-off" aria-hidden="true"></ha-icon
                                  >${d.muted}`:n}</div>
                    ${l||o==="off"?c:m`<div class="mute-text secondary">${d.muteUnknown}</div>`}
                </div>
                ${r?this._renderToggle("muteControl",r,d.mute,r.state==="on"?"mdi:volume-off":"mdi:volume-high"):c}
            </div>
            ${t&&i!==void 0?this._renderSlider(t,i,n,a):c}
        </div>`}_renderSlider(e,t,i,n){let r=(o,l,a)=>m`<button
                type="button"
                class=${l}
                aria-label=${a}
                title=${a}
                aria-disabled=${ce(e,t,o)===void 0?"true":"false"}
                @click=${()=>this._stepVolume(o)}
            >
                <ha-icon icon="mdi:${l}" aria-hidden="true"></ha-icon>
            </button>`;return m`<div class="row slider">
            ${r(-1,"minus",d.volumeDown)}
            <input
                type="range"
                class="grow"
                aria-label=${d.volume}
                aria-valuetext=${i}
                aria-busy=${n?"true":"false"}
                min=${e.min}
                max=${this._drag?.top??Math.max(e.ceiling,t)}
                step=${e.step}
                .value=${ae(String(t))}
                @pointerdown=${this._startGesture}
                @keydown=${this._startGesture}
                @keyup=${this._endGesture}
                @blur=${this._endGesture}
                @input=${this._dragVolume}
                @change=${this._releaseVolume}
                @pointercancel=${this._cancelDrag}
                @touchcancel=${this._cancelDrag}
            />
            ${r(1,"plus",d.volumeUp)}
        </div>`}_renderRoute(e,t){let i=`${e}Control`,n=this._entity(i),r=Fe(n);if(!r){let l=_(this._entity(e))?.state??d.unknown;return m`<div class=${e}>
                <div class="secondary">${t}</div>
                <div class="value">${l}</div>
            </div>`}let o=R(n);return m`<div class=${e}>
            <div class="secondary">
                <label for=${e}>${t}</label> ${he(o)}
            </div>
            <select
                id=${e}
                aria-busy=${o?"true":"false"}
                @keydown=${dt}
                @change=${l=>this._select(i,l)}
            >
                ${r.map(l=>m`<option
                            value=${l}
                            .selected=${ae(l===n?.state)}
                        >
                            ${l}
                        </option>`)}
            </select>
        </div>`}};function Ge(s){return s?.state==="on"||s?.state==="off"?s:void 0}function Fe(s){let e=_(s)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===s?.state)?e:void 0}function lt(s){s.repeat&&s.target.localName==="button"&&s.preventDefault()}function dt(s){let e=s.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(s.key)||s.key.length===1&&s.key!==" "&&!s.ctrlKey&&!s.metaKey)||ct(e))){s.preventDefault();try{e.showPicker()}catch{}}}function ct(s){try{return s.matches(":open")}catch{return!1}}function he(s){return s?m`<span class="unconfirmed">${d.unconfirmed}</span>`:c}customElements.get(ue)||(customElements.define(ue,pe),window.customCards??=[],window.customCards.push({type:ue,name:"TOPPING BLE",description:"Controls a TOPPING DX5 II.",documentationURL:"https://github.com/RoniSeppala/ha-topping-ble",preview:!0}));export{pe as ToppingBleCard};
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
