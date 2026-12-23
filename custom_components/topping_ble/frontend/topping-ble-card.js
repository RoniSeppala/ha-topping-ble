/* Generated from frontend/ by npm run build. Do not edit. */
var D=globalThis,I=D.ShadowRoot&&(D.ShadyCSS===void 0||D.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,J=Symbol(),me=new WeakMap,P=class{constructor(e,t,i){if(this._$cssResult$=!0,i!==J)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(I&&e===void 0){let i=t!==void 0&&t.length===1;i&&(e=me.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&me.set(t,e))}return e}toString(){return this.cssText}},fe=s=>new P(typeof s=="string"?s:s+"",void 0,J),X=(s,...e)=>{let t=s.length===1?s[0]:e.reduce((i,n,o)=>i+(r=>{if(r._$cssResult$===!0)return r.cssText;if(typeof r=="number")return r;throw Error("Value passed to 'css' function must be a 'css' function result: "+r+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(n)+s[o+1],s[0]);return new P(t,s,J)},_e=(s,e)=>{if(I)s.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let i=document.createElement("style"),n=D.litNonce;n!==void 0&&i.setAttribute("nonce",n),i.textContent=t.cssText,s.appendChild(i)}},Q=I?s=>s:s=>s instanceof CSSStyleSheet?(e=>{let t="";for(let i of e.cssRules)t+=i.cssText;return fe(t)})(s):s;var{is:Fe,defineProperty:We,getOwnPropertyDescriptor:Ke,getOwnPropertyNames:Ye,getOwnPropertySymbols:Je,getPrototypeOf:Xe}=Object,V=globalThis,ve=V.trustedTypes,Qe=ve?ve.emptyScript:"",Ze=V.reactiveElementPolyfillSupport,O=(s,e)=>s,Z={toAttribute(s,e){switch(e){case Boolean:s=s?Qe:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,e){let t=s;switch(e){case Boolean:t=s!==null;break;case Number:t=s===null?null:Number(s);break;case Object:case Array:try{t=JSON.parse(s)}catch{t=null}}return t}},$e=(s,e)=>!Fe(s,e),ge={attribute:!0,type:String,converter:Z,reflect:!1,useDefault:!1,hasChanged:$e};Symbol.metadata??=Symbol("metadata"),V.litPropertyMetadata??=new WeakMap;var g=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=ge){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let i=Symbol(),n=this.getPropertyDescriptor(e,i,t);n!==void 0&&We(this.prototype,e,n)}}static getPropertyDescriptor(e,t,i){let{get:n,set:o}=Ke(this.prototype,e)??{get(){return this[t]},set(r){this[t]=r}};return{get:n,set(r){let d=n?.call(this);o?.call(this,r),this.requestUpdate(e,d,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??ge}static _$Ei(){if(this.hasOwnProperty(O("elementProperties")))return;let e=Xe(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(O("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(O("properties"))){let t=this.properties,i=[...Ye(t),...Je(t)];for(let n of i)this.createProperty(n,t[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[i,n]of t)this.elementProperties.set(i,n)}this._$Eh=new Map;for(let[t,i]of this.elementProperties){let n=this._$Eu(t,i);n!==void 0&&this._$Eh.set(n,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let i=new Set(e.flat(1/0).reverse());for(let n of i)t.unshift(Q(n))}else e!==void 0&&t.push(Q(e));return t}static _$Eu(e,t){let i=t.attribute;return i===!1?void 0:typeof i=="string"?i:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let i of t.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return _e(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,i){this._$AK(e,i)}_$ET(e,t){let i=this.constructor.elementProperties.get(e),n=this.constructor._$Eu(e,i);if(n!==void 0&&i.reflect===!0){let o=(i.converter?.toAttribute!==void 0?i.converter:Z).toAttribute(t,i.type);this._$Em=e,o==null?this.removeAttribute(n):this.setAttribute(n,o),this._$Em=null}}_$AK(e,t){let i=this.constructor,n=i._$Eh.get(e);if(n!==void 0&&this._$Em!==n){let o=i.getPropertyOptions(n),r=typeof o.converter=="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:Z;this._$Em=n;let d=r.fromAttribute(t,o.type);this[n]=d??this._$Ej?.get(n)??d,this._$Em=null}}requestUpdate(e,t,i,n=!1,o){if(e!==void 0){let r=this.constructor;if(n===!1&&(o=this[e]),i??=r.getPropertyOptions(e),!((i.hasChanged??$e)(o,t)||i.useDefault&&i.reflect&&o===this._$Ej?.get(e)&&!this.hasAttribute(r._$Eu(e,i))))return;this.C(e,t,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:i,reflect:n,wrapped:o},r){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,r??t??this[e]),o!==!0||r!==void 0)||(this._$AL.has(e)||(this.hasUpdated||i||(t=void 0),this._$AL.set(e,t)),n===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[n,o]of this._$Ep)this[n]=o;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[n,o]of i){let{wrapped:r}=o,d=this[n];r!==!0||this._$AL.has(n)||d===void 0||this.C(n,void 0,o,d)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(t)):this._$EM()}catch(i){throw e=!1,this._$EM(),i}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};g.elementStyles=[],g.shadowRootOptions={mode:"open"},g[O("elementProperties")]=new Map,g[O("finalized")]=new Map,Ze?.({ReactiveElement:g}),(V.reactiveElementVersions??=[]).push("2.1.2");var te=globalThis,ye=s=>s,L=te.trustedTypes,be=L?L.createPolicy("lit-html",{createHTML:s=>s}):void 0,ie="$lit$",$=`lit$${Math.random().toFixed(9).slice(2)}$`,se="?"+$,et=`<${se}>`,E=document,H=()=>E.createComment(""),N=s=>s===null||typeof s!="object"&&typeof s!="function",ne=Array.isArray,Ce=s=>ne(s)||typeof s?.[Symbol.iterator]=="function",ee=`[ 	
\f\r]`,U=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Ae=/-->/g,xe=/>/g,A=RegExp(`>|${ee}(?:([^\\s"'>=/]+)(${ee}*=${ee}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ee=/'/g,we=/"/g,Te=/^(?:script|style|textarea|title)$/i,oe=s=>(e,...t)=>({_$litType$:s,strings:e,values:t}),m=oe(1),ct=oe(2),ut=oe(3),f=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),Se=new WeakMap,x=E.createTreeWalker(E,129);function Re(s,e){if(!ne(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return be!==void 0?be.createHTML(e):e}var Pe=(s,e)=>{let t=s.length-1,i=[],n,o=e===2?"<svg>":e===3?"<math>":"",r=U;for(let d=0;d<t;d++){let a=s[d],h,p,u=-1,v=0;for(;v<a.length&&(r.lastIndex=v,p=r.exec(a),p!==null);)v=r.lastIndex,r===U?p[1]==="!--"?r=Ae:p[1]!==void 0?r=xe:p[2]!==void 0?(Te.test(p[2])&&(n=RegExp("</"+p[2],"g")),r=A):p[3]!==void 0&&(r=A):r===A?p[0]===">"?(r=n??U,u=-1):p[1]===void 0?u=-2:(u=r.lastIndex-p[2].length,h=p[1],r=p[3]===void 0?A:p[3]==='"'?we:Ee):r===we||r===Ee?r=A:r===Ae||r===xe?r=U:(r=A,n=void 0);let y=r===A&&s[d+1].startsWith("/>")?" ":"";o+=r===U?a+et:u>=0?(i.push(h),a.slice(0,u)+ie+a.slice(u)+$+y):a+$+(u===-2?d:y)}return[Re(s,o+(s[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),i]},M=class s{constructor({strings:e,_$litType$:t},i){let n;this.parts=[];let o=0,r=0,d=e.length-1,a=this.parts,[h,p]=Pe(e,t);if(this.el=s.createElement(h,i),x.currentNode=this.el.content,t===2||t===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(n=x.nextNode())!==null&&a.length<d;){if(n.nodeType===1){if(n.hasAttributes())for(let u of n.getAttributeNames())if(u.endsWith(ie)){let v=p[r++],y=n.getAttribute(u).split($),k=/([.?@])?(.*)/.exec(v);a.push({type:1,index:o,name:k[2],strings:y,ctor:k[1]==="."?q:k[1]==="?"?j:k[1]==="@"?z:S}),n.removeAttribute(u)}else u.startsWith($)&&(a.push({type:6,index:o}),n.removeAttribute(u));if(Te.test(n.tagName)){let u=n.textContent.split($),v=u.length-1;if(v>0){n.textContent=L?L.emptyScript:"";for(let y=0;y<v;y++)n.append(u[y],H()),x.nextNode(),a.push({type:2,index:++o});n.append(u[v],H())}}}else if(n.nodeType===8)if(n.data===se)a.push({type:2,index:o});else{let u=-1;for(;(u=n.data.indexOf($,u+1))!==-1;)a.push({type:7,index:o}),u+=$.length-1}o++}}static createElement(e,t){let i=E.createElement("template");return i.innerHTML=e,i}};function w(s,e,t=s,i){if(e===f)return e;let n=i!==void 0?t._$Co?.[i]:t._$Cl,o=N(e)?void 0:e._$litDirective$;return n?.constructor!==o&&(n?._$AO?.(!1),o===void 0?n=void 0:(n=new o(s),n._$AT(s,t,i)),i!==void 0?(t._$Co??=[])[i]=n:t._$Cl=n),n!==void 0&&(e=w(s,n._$AS(s,e.values),n,i)),e}var B=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:i}=this._$AD,n=(e?.creationScope??E).importNode(t,!0);x.currentNode=n;let o=x.nextNode(),r=0,d=0,a=i[0];for(;a!==void 0;){if(r===a.index){let h;a.type===2?h=new T(o,o.nextSibling,this,e):a.type===1?h=new a.ctor(o,a.name,a.strings,this,e):a.type===6&&(h=new G(o,this,e)),this._$AV.push(h),a=i[++d]}r!==a?.index&&(o=x.nextNode(),r++)}return x.currentNode=E,n}p(e){let t=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(e,i,t),t+=i.strings.length-2):i._$AI(e[t])),t++}},T=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,i,n){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=i,this.options=n,this._$Cv=n?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=w(this,e,t),N(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==f&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Ce(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&N(this._$AH)?this._$AA.nextSibling.data=e:this.T(E.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:i}=e,n=typeof i=="number"?this._$AC(e):(i.el===void 0&&(i.el=M.createElement(Re(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===n)this._$AH.p(t);else{let o=new B(n,this),r=o.u(this.options);o.p(t),this.T(r),this._$AH=o}}_$AC(e){let t=Se.get(e.strings);return t===void 0&&Se.set(e.strings,t=new M(e)),t}k(e){ne(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,i,n=0;for(let o of e)n===t.length?t.push(i=new s(this.O(H()),this.O(H()),this,this.options)):i=t[n],i._$AI(o),n++;n<t.length&&(this._$AR(i&&i._$AB.nextSibling,n),t.length=n)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let i=ye(e).nextSibling;ye(e).remove(),e=i}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},S=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,i,n,o){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=n,this.options=o,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=c}_$AI(e,t=this,i,n){let o=this.strings,r=!1;if(o===void 0)e=w(this,e,t,0),r=!N(e)||e!==this._$AH&&e!==f,r&&(this._$AH=e);else{let d=e,a,h;for(e=o[0],a=0;a<o.length-1;a++)h=w(this,d[i+a],t,a),h===f&&(h=this._$AH[a]),r||=!N(h)||h!==this._$AH[a],h===c?e=c:e!==c&&(e+=(h??"")+o[a+1]),this._$AH[a]=h}r&&!n&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},q=class extends S{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},j=class extends S{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},z=class extends S{constructor(e,t,i,n,o){super(e,t,i,n,o),this.type=5}_$AI(e,t=this){if((e=w(this,e,t,0)??c)===f)return;let i=this._$AH,n=e===c&&i!==c||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,o=e!==c&&(i===c||n);n&&this.element.removeEventListener(this.name,this,i),o&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},G=class{constructor(e,t,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){w(this,e)}},Oe={M:ie,P:$,A:se,C:1,L:Pe,R:B,D:Ce,V:w,I:T,H:S,N:j,U:z,B:q,F:G},tt=te.litHtmlPolyfillSupport;tt?.(M,T),(te.litHtmlVersions??=[]).push("3.3.3");var Ue=(s,e,t)=>{let i=t?.renderBefore??e,n=i._$litPart$;if(n===void 0){let o=t?.renderBefore??null;i._$litPart$=n=new T(e.insertBefore(H(),o),o,void 0,t??{})}return n._$AI(s),n};var re=globalThis,b=class extends g{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=Ue(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return f}};b._$litElement$=!0,b.finalized=!0,re.litElementHydrateSupport?.({LitElement:b});var it=re.litElementPolyfillSupport;it?.({LitElement:b});(re.litElementVersions??=[]).push("4.2.2");var C={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},He=s=>(...e)=>({_$litDirective$:s,values:e}),F=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,i){this._$Ct=e,this._$AM=t,this._$Ci=i}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:St}=Oe;var Ne=s=>s.strings===void 0;var st={},Me=(s,e=st)=>s._$AH=e;var ae=He(class extends F{constructor(s){if(super(s),s.type!==C.PROPERTY&&s.type!==C.ATTRIBUTE&&s.type!==C.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Ne(s))throw Error("`live` bindings can only contain a single expression")}render(s){return s}update(s,[e]){if(e===f||e===c)return e;let t=s.element,i=s.name;if(s.type===C.PROPERTY){if(e===t[i])return f}else if(s.type===C.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(i))return f}else if(s.type===C.ATTRIBUTE&&t.getAttribute(i)===e+"")return f;return Me(s),e}});var ke="topping_ble",nt={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state"},ot=new Map(Object.entries(nt).map(([s,e])=>[e,s]));function De(s,e){let t={};for(let i of Object.values(s)){if(i?.device_id!==e||i.platform!==ke)continue;let n=i.entity_id.split(".",1)[0],o=ot.get(`${n}.${i.translation_key}`);o&&(t[o]??=i.entity_id)}return t}function Ie(s){return Object.values(s).find(e=>e?.platform===ke&&e.device_id)?.device_id}function _(s){return s&&!["unavailable","unknown",""].includes(s.state)?s:void 0}function R(s){return s?.attributes.pending===!0}var l={defaultName:"TOPPING DX5 II",unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOn:"On",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",notMuted:"Not muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",form:{device_id:"Device",name:"Name"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Enable device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control is not supported with the firmware of this device.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:s=>`Control is not supported with the present settings of the device: ${s}`};function Ve(s,e,t){let i=e!==void 0&&Number.isInteger(e)&&Number.isInteger(s)?0:1,n={minimumFractionDigits:i,maximumFractionDigits:i},o;try{o=new Intl.NumberFormat(t,n).format(s)}catch{o=new Intl.NumberFormat("en-GB",n).format(s)}return`${o.replace("-","−")} dB`}function W(s){return typeof s=="number"&&Number.isFinite(s)?s:void 0}function K(s){return s!==void 0&&/^-?\d+(\.\d+)?$/.test(s)?Number(s)+0:void 0}function le(s){let e=W(s?.attributes.step);return e!==void 0&&e>0?e:void 0}function Le(s,e,t){let i=Math.floor((s-e)/t+1e-6);return Math.round((e+i*t)*1e6)/1e6+0}function Y(s){let e=K(s?.state),t=W(s?.attributes.min),i=W(s?.attributes.max),n=le(s);if(e===void 0||t===void 0||i===void 0||n===void 0)return;let o=W(s?.attributes.effective_maximum_db),r=Le(Math.min(i,o??e),t,n);return r<t?void 0:{min:t,step:n,ceiling:r,level:e,limited:o!==void 0}}function de(s,e){let t=Le(e,s.min,s.step);return Math.max(s.min,Math.min(t,s.ceiling))}function ce(s,e,t){let i=de(s,e+t*s.step);return(i-e)*t>0?i:void 0}var Be=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function qe(s){let e=_(s("controlState")),t=e?.state;if(e&&t!=="available"){let n=e.attributes.detail;return t==="unsupported_setting"&&typeof n=="string"&&n?l.unsupportedSetting(n):Object.hasOwn(l.controlState,t??"")?l.controlState[t??""]:l.notice.unknownState}if(!e&&!Be.some(n=>_(s(n))))return l.notice.unreachable;let i=Y(_(s("volumeControl")));if(s("volumeControl")&&!i){if(_(s("outputMode"))?.state==="DAC")return l.notice.fixedVolume;if((_(s("muteControl"))??s("mute"))?.state==="on")return l.notice.muted}return Be.some(n=>s(n)&&!_(s(n)))?(_(s("powerControl"))??s("power"))?.state==="off"?l.controlState.standby:l.notice.unavailable:s("volumeControl")&&!i?l.notice.unavailable:i&&!i.limited?l.notice.noLimit:void 0}var je=X`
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

    button:disabled {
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
`;var ue="topping-ble-card",pe=class extends b{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};static styles=je;_hass;_ids={};_request;_ignoreSlider=!1;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>l.form[e.name]}}static getStubConfig(e){let t=Ie(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this._forgetVolume(),this._config=e,this._findEntities()}getCardSize(){return 6}getGridOptions(){return{columns:12,min_columns:9}}get hass(){return this._hass}set hass(e){let t=this._hass;this._hass=e;let i=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(t?.locale?.language===e?.locale?.language&&(!i||t?.devices[i]===e?.devices[i])&&Object.values(this._ids).every(n=>t?.states[n]===e?.states[n]))return;this._checkVolume(),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._forgetVolume()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?De(this._hass.entities,e):{}}_entity(e){let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}async _call(e,t,i={}){let n=this._ids[e];if(n===void 0||!this._hass)return!1;let o=n.split(".",1)[0];try{return await this._hass.callService(o,t,i,{entity_id:n}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}_select(e,t){let i=t.target.value,n=this._entity(e);Ge(n)?.includes(i)&&i!==n?.state?this._call(e,"select_option",{option:i}):this.requestUpdate()}_volume(){return Y(_(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._drag;t&&(!e||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let i=this._request;if(i&&e?.level!==i.level){let n=e?i.targets.indexOf(e.level):-1;e&&n>=0?(i.level=e.level,i.targets.splice(0,n)):this._request=void 0}}_forgetVolume(){this._drag&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){this._drag=void 0,this._ignoreSlider=!0,this.requestUpdate()}async _setVolume(e,t){let i=this._request??={level:e.level,targets:[],target:t,calls:0};i.targets.push(t),i.target=t;let n=++i.calls;this.requestUpdate();let o=await this._call("volumeControl","set_value",{value:t});this._request===i&&(!o||n===i.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),i=t&&ce(t,this._request?.target??t.level,e);t&&i!==void 0&&this._setVolume(t,i)}_startGesture(){this._ignoreSlider=!1}_dragVolume(e){let t=e.target,i=this._volume(),n=K(t.value);if(this._ignoreSlider||!i||n===void 0){this.requestUpdate();return}this._drag=this._drag?{...this._drag,value:n}:{value:n,top:Number(t.max),range:i}}_releaseVolume(){let e=this._drag;this._drag=void 0,this._ignoreSlider=!1,this.requestUpdate();let t=this._volume();if(!e||!t)return;let i=this._request?.target??t.level,n=de(t,e.value);e.value!==i&&n!==i&&this._setVolume(t,n)}render(){let e=this._hass,t=this._config;if(!e||!t)return c;let i=t.device_id?e.devices[t.device_id]:void 0,n=t.name||i?.name_by_user||i?.name||l.defaultName;if(Object.keys(this._ids).length===0)return m`<ha-card>
                <div class="content">
                    <h2 class="name">${n}</h2>
                    <p class="hint secondary">
                        ${t.device_id?l.hint.notFound:l.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let o=qe(r=>this._entity(r));return m`<ha-card>
            <div class="content">
                ${this._renderHeader(n)} ${this._renderVolume()}
                <div class="routes">
                    ${this._renderRoute("input",l.input)}
                    ${this._renderRoute("output",l.output)}
                </div>
                <div class="notice" role="status" aria-live="polite">
                    ${o?m`<p>${o}</p>`:c}
                </div>
            </div>
        </ha-card>`}_renderHeader(e){let t=ze(this._entity("powerControl")),i=(t??this._entity("power"))?.state,n=i==="on"?l.powerOn:i==="off"?l.powerOff:l.unknown;return m`<div class="row">
            <div class="grow">
                <h2 class="name">${e}</h2>
                <div class="status secondary">
                    <span class="visually-hidden">${l.power}: </span>${n}
                    ${he(R(t))}
                </div>
            </div>
            ${t?this._renderToggle("powerControl",t,l.power,"mdi:power"):c}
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
        </button>`}_renderVolume(){let e=this._entity("volumeControl"),t=this._volume(),i=t?this._drag?.value??this._request?.target??t.level:K(this._entity("volume")?.state),n=i===void 0?l.unknown:Ve(i,le(e),this._hass?.locale?.language),o=ze(this._entity("muteControl")),r=(o??this._entity("mute"))?.state,d=r==="on"?l.muted:o?c:r==="off"?l.notMuted:l.muteUnknown,a=t!==void 0&&(this._request!==void 0||R(e));return m`<div class="volume" role="group" aria-label=${l.volume}>
            <div class="row">
                <div class="grow">
                    <div class="secondary">
                        ${l.volume} ${he(a||R(o))}
                    </div>
                    <div class="level">${n}</div>
                    <div class="mute-text secondary">${d}</div>
                </div>
                ${o?this._renderToggle("muteControl",o,l.mute,o.state==="on"?"mdi:volume-off":"mdi:volume-high"):c}
            </div>
            ${t&&i!==void 0?this._renderSlider(t,i,n,a):c}
        </div>`}_renderSlider(e,t,i,n){let o=(r,d,a)=>m`<button
                type="button"
                class=${d}
                aria-label=${a}
                title=${a}
                ?disabled=${ce(e,t,r)===void 0}
                @click=${()=>this._stepVolume(r)}
            >
                <ha-icon icon="mdi:${d}" aria-hidden="true"></ha-icon>
            </button>`;return m`<div class="row slider">
            ${o(-1,"minus",l.volumeDown)}
            <input
                type="range"
                class="grow"
                aria-label=${l.volume}
                aria-valuetext=${i}
                aria-busy=${n?"true":"false"}
                min=${e.min}
                max=${this._drag?.top??Math.max(e.ceiling,t)}
                step=${e.step}
                .value=${ae(String(t))}
                @pointerdown=${this._startGesture}
                @keydown=${this._startGesture}
                @input=${this._dragVolume}
                @change=${this._releaseVolume}
                @pointercancel=${this._cancelDrag}
                @touchcancel=${this._cancelDrag}
            />
            ${o(1,"plus",l.volumeUp)}
        </div>`}_renderRoute(e,t){let i=`${e}Control`,n=this._entity(i),o=Ge(n);if(!o){let d=_(this._entity(e))?.state??l.unknown;return m`<div class=${e}>
                <div class="secondary">${t}</div>
                <div class="value">${d}</div>
            </div>`}let r=R(n);return m`<div class=${e}>
            <div class="secondary">
                <label for=${e}>${t}</label> ${he(r)}
            </div>
            <select
                id=${e}
                aria-busy=${r?"true":"false"}
                @change=${d=>this._select(i,d)}
            >
                ${o.map(d=>m`<option
                            value=${d}
                            .selected=${ae(d===n?.state)}
                        >
                            ${d}
                        </option>`)}
            </select>
        </div>`}};function ze(s){return s?.state==="on"||s?.state==="off"?s:void 0}function Ge(s){let e=_(s)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===s?.state)?e:void 0}function he(s){return s?m`<span class="unconfirmed">${l.unconfirmed}</span>`:c}customElements.get(ue)||(customElements.define(ue,pe),window.customCards??=[],window.customCards.push({type:ue,name:"TOPPING BLE",description:"Controls a TOPPING DX5 II.",documentationURL:"https://github.com/RoniSeppala/ha-topping-ble"}));export{pe as ToppingBleCard};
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
