/* Generated from frontend/ by npm run build. Do not edit. */
var de=globalThis,ce=de.ShadowRoot&&(de.ShadyCSS===void 0||de.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Oe=Symbol(),Ye=new WeakMap,F=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==Oe)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(ce&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=Ye.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&Ye.set(t,e))}return e}toString(){return this.cssText}},Je=s=>new F(typeof s=="string"?s:s+"",void 0,Oe),Le=(s,...e)=>{let t=s.length===1?s[0]:e.reduce((n,i,r)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+s[r+1],s[0]);return new F(t,s,Oe)},et=(s,e)=>{if(ce)s.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),i=de.litNonce;i!==void 0&&n.setAttribute("nonce",i),n.textContent=t.cssText,s.appendChild(n)}},qe=ce?s=>s:s=>s instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return Je(t)})(s):s;var{is:Kt,defineProperty:Qt,getOwnPropertyDescriptor:Wt,getOwnPropertyNames:Xt,getOwnPropertySymbols:Zt,getPrototypeOf:Yt}=Object,ue=globalThis,tt=ue.trustedTypes,Jt=tt?tt.emptyScript:"",en=ue.reactiveElementPolyfillSupport,K=(s,e)=>s,Me={toAttribute(s,e){switch(e){case Boolean:s=s?Jt:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,e){let t=s;switch(e){case Boolean:t=s!==null;break;case Number:t=s===null?null:Number(s);break;case Object:case Array:try{t=JSON.parse(s)}catch{t=null}}return t}},it=(s,e)=>!Kt(s,e),nt={attribute:!0,type:String,converter:Me,reflect:!1,useDefault:!1,hasChanged:it};Symbol.metadata??=Symbol("metadata"),ue.litPropertyMetadata??=new WeakMap;var w=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=nt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),i=this.getPropertyDescriptor(e,n,t);i!==void 0&&Qt(this.prototype,e,i)}}static getPropertyDescriptor(e,t,n){let{get:i,set:r}=Wt(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:i,set(o){let d=i?.call(this);r?.call(this,o),this.requestUpdate(e,d,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??nt}static _$Ei(){if(this.hasOwnProperty(K("elementProperties")))return;let e=Yt(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(K("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(K("properties"))){let t=this.properties,n=[...Xt(t),...Zt(t)];for(let i of n)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,i]of t)this.elementProperties.set(n,i)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let i=this._$Eu(t,n);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let i of n)t.unshift(qe(i))}else e!==void 0&&t.push(qe(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return et(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,n);if(i!==void 0&&n.reflect===!0){let r=(n.converter?.toAttribute!==void 0?n.converter:Me).toAttribute(t,n.type);this._$Em=e,r==null?this.removeAttribute(i):this.setAttribute(i,r),this._$Em=null}}_$AK(e,t){let n=this.constructor,i=n._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let r=n.getPropertyOptions(i),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:Me;this._$Em=i;let d=o.fromAttribute(t,r.type);this[i]=d??this._$Ej?.get(i)??d,this._$Em=null}}requestUpdate(e,t,n,i=!1,r){if(e!==void 0){let o=this.constructor;if(i===!1&&(r=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??it)(r,t)||n.useDefault&&n.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:i,wrapped:r},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),r!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,r]of this._$Ep)this[i]=r;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[i,r]of n){let{wrapped:o}=r,d=this[i];o!==!0||this._$AL.has(i)||d===void 0||this.C(i,void 0,r,d)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};w.elementStyles=[],w.shadowRootOptions={mode:"open"},w[K("elementProperties")]=new Map,w[K("finalized")]=new Map,en?.({ReactiveElement:w}),(ue.reactiveElementVersions??=[]).push("2.1.2");var Ue=globalThis,st=s=>s,pe=Ue.trustedTypes,rt=pe?pe.createPolicy("lit-html",{createHTML:s=>s}):void 0,Ne="$lit$",C=`lit$${Math.random().toFixed(9).slice(2)}$`,Ie="?"+C,tn=`<${Ie}>`,L=document,W=()=>L.createComment(""),X=s=>s===null||typeof s!="object"&&typeof s!="function",Ve=Array.isArray,ut=s=>Ve(s)||typeof s?.[Symbol.iterator]=="function",He=`[ 	
\f\r]`,Q=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,ot=/-->/g,at=/>/g,P=RegExp(`>|${He}(?:([^\\s"'>=/]+)(${He}*=${He}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),lt=/'/g,dt=/"/g,pt=/^(?:script|style|textarea|title)$/i,De=s=>(e,...t)=>({_$litType$:s,strings:e,values:t}),u=De(1),S=De(2),En=De(3),x=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),ct=new WeakMap,O=L.createTreeWalker(L,129);function ht(s,e){if(!Ve(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return rt!==void 0?rt.createHTML(e):e}var ft=(s,e)=>{let t=s.length-1,n=[],i,r=e===2?"<svg>":e===3?"<math>":"",o=Q;for(let d=0;d<t;d++){let l=s[d],p,h,f=-1,_=0;for(;_<l.length&&(o.lastIndex=_,h=o.exec(l),h!==null);)_=o.lastIndex,o===Q?h[1]==="!--"?o=ot:h[1]!==void 0?o=at:h[2]!==void 0?(pt.test(h[2])&&(i=RegExp("</"+h[2],"g")),o=P):h[3]!==void 0&&(o=P):o===P?h[0]===">"?(o=i??Q,f=-1):h[1]===void 0?f=-2:(f=o.lastIndex-h[2].length,p=h[1],o=h[3]===void 0?P:h[3]==='"'?dt:lt):o===dt||o===lt?o=P:o===ot||o===at?o=Q:(o=P,i=void 0);let m=o===P&&s[d+1].startsWith("/>")?" ":"";r+=o===Q?l+tn:f>=0?(n.push(p),l.slice(0,f)+Ne+l.slice(f)+C+m):l+C+(f===-2?d:m)}return[ht(s,r+(s[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},Z=class s{constructor({strings:e,_$litType$:t},n){let i;this.parts=[];let r=0,o=0,d=e.length-1,l=this.parts,[p,h]=ft(e,t);if(this.el=s.createElement(p,n),O.currentNode=this.el.content,t===2||t===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(i=O.nextNode())!==null&&l.length<d;){if(i.nodeType===1){if(i.hasAttributes())for(let f of i.getAttributeNames())if(f.endsWith(Ne)){let _=h[o++],m=i.getAttribute(f).split(C),T=/([.?@])?(.*)/.exec(_);l.push({type:1,index:r,name:T[2],strings:m,ctor:T[1]==="."?fe:T[1]==="?"?me:T[1]==="@"?ge:M}),i.removeAttribute(f)}else f.startsWith(C)&&(l.push({type:6,index:r}),i.removeAttribute(f));if(pt.test(i.tagName)){let f=i.textContent.split(C),_=f.length-1;if(_>0){i.textContent=pe?pe.emptyScript:"";for(let m=0;m<_;m++)i.append(f[m],W()),O.nextNode(),l.push({type:2,index:++r});i.append(f[_],W())}}}else if(i.nodeType===8)if(i.data===Ie)l.push({type:2,index:r});else{let f=-1;for(;(f=i.data.indexOf(C,f+1))!==-1;)l.push({type:7,index:r}),f+=C.length-1}r++}}static createElement(e,t){let n=L.createElement("template");return n.innerHTML=e,n}};function q(s,e,t=s,n){if(e===x)return e;let i=n!==void 0?t._$Co?.[n]:t._$Cl,r=X(e)?void 0:e._$litDirective$;return i?.constructor!==r&&(i?._$AO?.(!1),r===void 0?i=void 0:(i=new r(s),i._$AT(s,t,n)),n!==void 0?(t._$Co??=[])[n]=i:t._$Cl=i),i!==void 0&&(e=q(s,i._$AS(s,e.values),i,n)),e}var he=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,i=(e?.creationScope??L).importNode(t,!0);O.currentNode=i;let r=O.nextNode(),o=0,d=0,l=n[0];for(;l!==void 0;){if(o===l.index){let p;l.type===2?p=new I(r,r.nextSibling,this,e):l.type===1?p=new l.ctor(r,l.name,l.strings,this,e):l.type===6&&(p=new _e(r,this,e)),this._$AV.push(p),l=n[++d]}o!==l?.index&&(r=O.nextNode(),o++)}return O.currentNode=L,i}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},I=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,i){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=q(this,e,t),X(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==x&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):ut(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&X(this._$AH)?this._$AA.nextSibling.data=e:this.T(L.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,i=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=Z.createElement(ht(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===i)this._$AH.p(t);else{let r=new he(i,this),o=r.u(this.options);r.p(t),this.T(o),this._$AH=r}}_$AC(e){let t=ct.get(e.strings);return t===void 0&&ct.set(e.strings,t=new Z(e)),t}k(e){Ve(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,i=0;for(let r of e)i===t.length?t.push(n=new s(this.O(W()),this.O(W()),this,this.options)):n=t[i],n._$AI(r),i++;i<t.length&&(this._$AR(n&&n._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=st(e).nextSibling;st(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},M=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,i,r){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=r,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=c}_$AI(e,t=this,n,i){let r=this.strings,o=!1;if(r===void 0)e=q(this,e,t,0),o=!X(e)||e!==this._$AH&&e!==x,o&&(this._$AH=e);else{let d=e,l,p;for(e=r[0],l=0;l<r.length-1;l++)p=q(this,d[n+l],t,l),p===x&&(p=this._$AH[l]),o||=!X(p)||p!==this._$AH[l],p===c?e=c:e!==c&&(e+=(p??"")+r[l+1]),this._$AH[l]=p}o&&!i&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},fe=class extends M{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},me=class extends M{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},ge=class extends M{constructor(e,t,n,i,r){super(e,t,n,i,r),this.type=5}_$AI(e,t=this){if((e=q(this,e,t,0)??c)===x)return;let n=this._$AH,i=e===c&&n!==c||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,r=e!==c&&(n===c||i);i&&this.element.removeEventListener(this.name,this,n),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},_e=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){q(this,e)}},mt={M:Ne,P:C,A:Ie,C:1,L:ft,R:he,D:ut,V:q,I,H:M,N:me,U:ge,B:fe,F:_e},nn=Ue.litHtmlPolyfillSupport;nn?.(Z,I),(Ue.litHtmlVersions??=[]).push("3.3.3");var gt=(s,e,t)=>{let n=t?.renderBefore??e,i=n._$litPart$;if(i===void 0){let r=t?.renderBefore??null;n._$litPart$=i=new I(e.insertBefore(W(),r),r,void 0,t??{})}return i._$AI(s),i};var Be=globalThis,A=class extends w{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=gt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return x}};A._$litElement$=!0,A.finalized=!0,Be.litElementHydrateSupport?.({LitElement:A});var sn=Be.litElementPolyfillSupport;sn?.({LitElement:A});(Be.litElementVersions??=[]).push("4.2.2");var H={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},_t=s=>(...e)=>({_$litDirective$:s,values:e}),ve=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:Vn}=mt;var vt=s=>s.strings===void 0;var rn={},bt=(s,e=rn)=>s._$AH=e;var Y=_t(class extends ve{constructor(s){if(super(s),s.type!==H.PROPERTY&&s.type!==H.ATTRIBUTE&&s.type!==H.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!vt(s))throw Error("`live` bindings can only contain a single expression")}render(s){return s}update(s,[e]){if(e===x||e===c)return e;let t=s.element,n=s.name;if(s.type===H.PROPERTY){if(e===t[n])return x}else if(s.type===H.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return x}else if(s.type===H.ATTRIBUTE&&t.getAttribute(n)===e+"")return x;return bt(s),e}});var yt="topping_ble",on={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},be=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function xt(s){return s.endsWith("Control")}var an=new Map(Object.entries(on).map(([s,e])=>[e,s]));function $t(s,e,t){let n={};for(let i of Object.values(s)){if(i?.device_id!==e||i.platform!==yt)continue;let r=i.entity_id.split(".",1)[0],o=an.get(`${r}.${i.translation_key}`);o&&t.includes(o)&&(n[o]??=i.entity_id)}return n}function wt(s){return Object.values(s).find(e=>e?.platform===yt&&e.device_id)?.device_id}function b(s){return s&&!["unavailable","unknown",""].includes(s.state)?s:void 0}function g(s){return s?.attributes.pending===!0}var Ge={unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",card:{name:"TOPPING BLE",description:"Controls a TOPPING DX5 II."},compactCard:{name:"TOPPING BLE compact",description:"Power, volume, input and output in little space."},mediumCard:{name:"TOPPING BLE medium",description:"Adds the PEQ with its curve, high gain and crossfeed."},expandedCard:{name:"TOPPING BLE expanded",description:"A full control panel with a volume dial, sound and display settings."},offline:"Not connected",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:"Calculated PEQ curve, between {lowest} and {highest}",left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:"{name} theme",brightness:"Display brightness",peqName:"{name} ({slot})",peqNames:"Names of the PEQ slots",choices:"Choices on the device",choicesHint:"Only the marked choices are offered on this card, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},form:{device_id:"Device",name:"Name"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:"Control is not supported with the present settings of the device: {detail}"};var At="TOPPING DX5 II",a=Fe(Ge,void 0),Ct=new URL(import.meta.url),dn=3e4,Et="en",ze=1/0,Tt=0,je=new Set;function Rt(s){return je.add(s),()=>je.delete(s)}function J(s){let e=s&&/^[a-z]+(-[a-z0-9]+)*$/i.test(s)?s:"en";e===Et&&Date.now()<ze||(Et=e,ze=1/0,cn(e))}async function cn(s){let e=++Tt,t,n=!1;if(s!=="en")try{let i=await fetch(new URL(`translations/${s}.json${Ct.search}`,Ct));i.ok?t=await i.json():n=i.status!==404}catch{n=!0}if(e===Tt){ze=n?Date.now()+dn:1/0,Object.assign(a,Fe(Ge,t));for(let i of je)i()}}function Fe(s,e){return Object.fromEntries(Object.entries(s).map(([t,n])=>{let i=un(e)&&Object.hasOwn(e,t)?e[t]:void 0;return typeof n!="string"?[t,Fe(n,i)]:[t,pn(i,n)?i:n]}))}function un(s){return typeof s=="object"&&s!==null}function pn(s,e){return typeof s=="string"&&s.trim()!==""&&St(s)===St(e)}function St(s){return[...new Set(s.match(/\{\w+\}/g))].sort().join()}function R(s,e){return s.replace(/\{(\w+)\}/g,(t,n)=>Object.hasOwn(e,n)?e[n]:t)}function ye(s,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(s)?0:1,i={minimumFractionDigits:n,maximumFractionDigits:n},r;try{r=new Intl.NumberFormat(t,i).format(s)}catch{r=new Intl.NumberFormat("en-GB",i).format(s)}return`${r.replace("-","−")} dB`}var hn={off:["off","Off"],cPresets:["c_presets","C presets"],sPresets:["s_presets","S presets"],c1:["c1","C1: Small Room"],c2:["c2","C2: Studio"],s1:["s1","S1: Improved"],s2:["s2","S2: bs2b-Default"],s3:["s3","S3: bs2b-ChuMoy"],s4:["s4","S4: bs2b-JanMeier"],low:["low","Low"],high:["high","High"],dac:["dac","DAC"]};function y(s,e){return s!==void 0&&hn[e].includes(s)}function V(s,e){return s?.find(t=>y(t,e))}function xe(s){return s.split(":",1)[0].replace(/^[a-z]_?\d+$/,e=>e.toUpperCase().replace("_","-"))}var $e=["EQ1","EQ2","EQ3","EQ4","EQ5","EQ6","EQ7"],fn={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"};function kt(s,e){return s==="input"?fn[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}function we(s){return typeof s=="number"&&Number.isFinite(s)?s:void 0}function D(s){return s!==void 0&&/^-?\d+(\.\d+)?$/.test(s)?Number(s)+0:void 0}function Ke(s){let e=we(s?.attributes.step);return e!==void 0&&e>0?e:void 0}function Pt(s,e,t){let n=Math.floor((s-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function Ce(s){let e=D(s?.state),t=we(s?.attributes.min),n=we(s?.attributes.max),i=Ke(s);if(e===void 0||t===void 0||n===void 0||i===void 0)return;let r=we(s?.attributes.effective_maximum_db),o=Pt(Math.min(n,r??e),t,i);return o<t?void 0:{min:t,step:i,ceiling:o,level:e,limited:r!==void 0}}function ee(s,e){let t=Pt(e,s.min,s.step);return Math.max(s.min,Math.min(t,s.ceiling))}function B(s,e,t){let n=ee(s,e+t*s.step);return(n-e)*t>0?n:void 0}var Ot=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function Lt(s){let e=b(s("controlState")),t=e?.state;if(e&&t!=="available"){let i=e.attributes.detail;return t==="unsupported_setting"&&typeof i=="string"&&i?R(a.unsupportedSetting,{detail:i}):Object.hasOwn(a.controlState,t??"")?a.controlState[t??""]:a.notice.unknownState}if(!e&&!Ot.some(i=>b(s(i))))return a.notice.unreachable;let n=Ce(b(s("volumeControl")));if(s("volumeControl")&&!n){if(y(s("outputMode")?.state,"dac"))return a.notice.fixedVolume;if((b(s("muteControl"))??s("mute"))?.state==="on")return a.notice.muted}return Ot.some(i=>s(i)&&!b(s(i)))?(b(s("powerControl"))??s("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:s("volumeControl")&&!n?a.notice.unavailable:n&&!n.limited?a.notice.noLimit:void 0}var mn=100,Ee=class extends A{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=be;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_ignoreSlider=!1;_releaseTimer;_stopTexts;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){J(e.locale?.language);let t=wt(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e&&J(e.locale?.language),e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let i=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&t?.formatEntityState===e?.formatEntityState&&(!i||t?.devices[i]===e?.devices[i])&&Object.values(this._ids).every((r,o)=>this._seen[o]===e?.states[r]))return;this._seen=Object.values(this._ids).map(r=>e?.states[r]),this._checkVolume(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._stopTexts=Rt(()=>this.requestUpdate()),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._stopTexts?.(),this._forgetVolume()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?$t(this._hass.entities,e,this.roles):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(xt(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}_format(e,t){let n=this._ids[e],i=n===void 0?void 0:this._hass?.states[n];return i&&this._hass?.formatEntityState(i,t)||t}async _call(e,t,n={}){let i=this._ids[e];if(i===void 0||!this._hass)return!1;let r=i.split(".",1)[0];try{return await this._hass.callService(r,t,n,{entity_id:i}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e),i=n?.state,r=t!==i||t!==(this._requested[e]??i);if(!te(n)?.includes(t)||!r){this.requestUpdate();return}let o=this._requested;o[e]=t,await this._call(e,"select_option",{option:t}),o[e]===t&&delete o[e]}_selectValue(e,t){let n=V(te(this._entity(e)),t);n!==void 0&&this._selectOption(e,n)}_volume(){return Ce(b(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._drag,n=(this._entity("outputControl")??this._entity("output"))?.state,i=n!==this._output;this._output=n,t&&(!e||i||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let r=this._request;if(r&&e?.level!==r.level){let o=e?r.targets.indexOf(e.level):-1;e&&o>=0?(r.level=e.level,r.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){this._drag&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),window.removeEventListener("pointerup",this._endGesture),this._drag=void 0,this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let i=++n.calls;this.requestUpdate();let r=await this._call("volumeControl","set_value",{value:t});this._request===n&&(!r||i===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&B(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_startGesture(e){clearTimeout(this._releaseTimer),this._ignoreSlider=!1,e.type==="pointerdown"&&(this._drag=void 0,window.addEventListener("pointerup",this._endGesture,{once:!0}))}_endGesture=()=>{clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>{this._drag=void 0},mn)};_dragVolume(e){let t=e.target,n=this._volume(),i=D(t.value);if(this._ignoreSlider||!n||i===void 0){this.requestUpdate();return}this._drag=this._drag?{...this._drag,value:i}:{value:i,top:Number(t.max),range:n}}_releaseVolume(){let e=this._drag;this._drag=void 0,this._ignoreSlider=!1,this.requestUpdate();let t=this._volume();if(!e||!t)return;let n=this._request?.target??t.level,i=ee(t,e.value);e.value!==n&&i!==n&&this._setVolume(t,i)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:D(this._entity("volume")?.state),i=n===void 0?a.unknown:ye(n,Ke(e),this._hass?.locale?.language),r=ne(this._entity("muteControl")),o=(r??this._entity("mute"))?.state,d=o==="on",l=t!==void 0&&(this._request!==void 0||g(e));return{range:t,shown:n,level:i,mute:r,muteState:o,muted:d,pending:l}}render(){let e=this._hass,t=this._config;if(!e||!t)return c;let n=t.device_id?e.devices[t.device_id]:void 0,i=t.name||n?.name_by_user||n?.name||At;if(Object.keys(this._ids).length===0)return u`<ha-card>
                <div class="content">
                    <h2 class="name">${i}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let r=this._isLive()?Lt(o=>this._entity(o)):a.notice.disconnected;return u`<ha-card>
            <div class=${this.contentClass()} @keydown=${gn}>
                ${this.renderContent(i)}
                <div class="notice" role="status" aria-live="polite">
                    ${r?u`<p>${r}</p>`:c}
                </div>
            </div>
        </ha-card>`}_renderRange(e,t,n,i){return u`<input
            type="range"
            aria-label=${a.volume}
            aria-valuetext=${n}
            aria-busy=${i?"true":"false"}
            min=${e.min}
            max=${this._drag?.top??Math.max(e.ceiling,t)}
            step=${e.step}
            .value=${Y(String(t))}
            @pointerdown=${this._startGesture}
            @keydown=${this._startGesture}
            @keyup=${this._endGesture}
            @blur=${this._endGesture}
            @input=${this._dragVolume}
            @change=${this._releaseVolume}
            @pointercancel=${this._cancelDrag}
            @touchcancel=${this._cancelDrag}
        />`}};function ne(s){return s?.state==="on"||s?.state==="off"?s:void 0}function te(s){let e=b(s)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===s?.state)?e:void 0}function gn(s){s.repeat&&s.target.localName==="button"&&s.preventDefault()}function qt(s){let e=s.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(s.key)||s.key.length===1&&s.key!==" "&&!s.ctrlKey&&!s.metaKey)||_n(e))){s.preventDefault();try{e.showPicker()}catch{}}}function _n(s){try{return s.matches(":open")}catch{return!1}}var U=[{name:"C1",value:"c1",kind:"cPresets",role:"crossfeedCControl"},{name:"C2",value:"c2",kind:"cPresets",role:"crossfeedCControl"},{name:"S1",value:"s1",kind:"sPresets",role:"crossfeedSControl"},{name:"S2",value:"s2",kind:"sPresets",role:"crossfeedSControl"},{name:"S3",value:"s3",kind:"sPresets",role:"crossfeedSControl"},{name:"S4",value:"s4",kind:"sPresets",role:"crossfeedSControl"}];var Mt=Le`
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
    .line,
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

    .compact .pills button {
        flex: 1 0 auto;
    }

    /* The selected choice of a group. What is only switched on is tinted instead. */
    :is(.pills, .segments, .tiles) button[aria-pressed="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    .line .label {
        flex: none;
        width: 42px;
    }

    .line {
        align-items: baseline;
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

    @container (max-width: 300px) {
        .panels.three {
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
`;var ie=[...be,"samplingRate","enabledInputs","enabledOutputs"],$=class extends Ee{static styles=Mt;roles=ie;_crossfeedKind="cPresets";_wantedCrossfeed;_has(e){return this._ids[e]!==void 0}get _power(){return(ne(this._entity("powerControl"))??b(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return b(this._entity(e))?.state}_enabled(e){return E(this._entity(e),"enabled")}_offered(e,t,n){let i=this._enabled(t);return i?e.filter(r=>i.includes(xe(r))||r===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=D(this._value("samplingRate")),n=this._value("input")===void 0?"inputControl":"input",i=this._value(n);return[i===void 0?void 0:this._format(n,i),t===void 0?void 0:`${this._number(t)} kHz`].filter(Boolean).join(" · ")||a.on}_number(e){try{return new Intl.NumberFormat(this.hass?.locale?.language).format(e)}catch{return String(e)}}_renderHeader(e){return u`<div class="header">
            <div class="badge" aria-hidden="true"><ha-icon icon="mdi:audio-video"></ha-icon></div>
            <div class="titles">
                <h2 class="name">${e}</h2>
                <div class="status"><span class="dot" aria-hidden="true"></span>${this._stream()}</div>
            </div>
            ${this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}
        </div>`}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high",n=e==="on"||e==="off"?a.mute:a.muteUnknown;return this._renderRoundButton("muteControl",e,n,t)}_renderRoundButton(e,t,n,i){if(!this._has(e))return c;let r=ne(this._entity(e));return u`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${g(r)?a.unconfirmed:n}
            aria-pressed=${t==="on"?"true":t==="off"?"false":c}
            aria-busy=${g(r)?"true":"false"}
            ?disabled=${!r}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${i} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{pending:e,mute:t}=this._volumeView(),n=e||g(t);return u`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${n?"true":"false"}
            title=${n?a.unconfirmed:c}
            >${this._levelText()}</span
        >`}_levelText(){let{level:e,muted:t}=this._volumeView();return t?u`${a.muted} <span class="muted-level">${e}</span>`:this._muteUnknown?u`${e} <span class="muted-level">${a.muteUnknown}</span>`:e}get _muteUnknown(){let{muteState:e}=this._volumeView();return this._power==="on"&&e!==void 0&&!/^(on|off)$/.test(e)}_renderBar(){let{range:e,shown:t,level:n,pending:i}=this._volumeView();return u`<div
            class="bar ${e?"":"fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${i?"true":"false"}
        >
            ${this._renderLevel()}
            ${e&&t!==void 0?u`<div class="fill" aria-hidden="true"><span>${this._levelText()}</span></div>
                      ${this._renderRange(e,t,n,i)}`:c}
        </div>`}_renderSteps(){return u`<div class="steps">
            ${this._renderStep(-1)} ${this._renderMuteButton()} ${this._renderStep(1)}
        </div>`}_renderStep(e){if(!this._has("volumeControl"))return c;let{range:t,shown:n}=this._volumeView(),i=e>0?"plus":"minus",r=e>0?a.volumeUp:a.volumeDown,o=t&&n!==void 0&&B(t,n,e)!==void 0;return u`<button
            type="button"
            class="round ${i}"
            aria-label=${r}
            title=${r}
            ?disabled=${!t}
            aria-disabled=${o?"false":"true"}
            @click=${()=>this._stepVolume(e)}
        >
            <ha-icon icon="mdi:${i}" aria-hidden="true"></ha-icon>
        </button>`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_route(e){let t=`${e}Control`,n=this._entity(t),i=te(n),r=i?n?.state:this._value(e)??n?.state,o=r!==void 0&&!["unavailable","unknown"].includes(r),d=i??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??[],l=o&&!d.includes(r)?[...d,r]:d;return{role:t,control:n,shown:l,active:r,usable:i!==void 0}}_routes(e){let{role:t,control:n,shown:i,active:r,usable:o}=this._route(e);return i.map(d=>({label:this._format(t,d),icon:kt(e,d),active:d===r,pending:d===r&&g(n),usable:o,choose:()=>{this._selectOption(t,d)}}))}_renderRouteList(e,t){let{role:n,control:i,shown:r,active:o,usable:d}=this._route(e);return this._renderList(e,t,r.map(l=>[l,this._format(n,l)]),o,d,g(i),l=>{this._selectOption(n,l)})}_optionChoices(e){let t=this._entity(e);return(te(t)??[]).map(n=>({label:this._format(e,n),active:n===t?.state,pending:n===t?.state&&g(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,i=""){let r=n.length>4?Math.ceil(n.length/2):n.length||1;return u`<div
            class="${e} ${i} ${r>3?"tight":""}"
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
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let r=(o,d)=>({label:d,active:!1,pending:g(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[r("turn_off",a.off),r("turn_on",a.on)],`small ${e}`)}let i=ne(n);return We(e,t,i?.state==="on",i,()=>this._toggle(e))}_renderList(e,t,n,i,r,o,d){let l=n.some(([p])=>p===i);return u`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:c}
            ?disabled=${!r}
            @keydown=${qt}
            @change=${p=>{d(p.currentTarget.value),this.requestUpdate()}}
        >
            ${l?c:u`<option value="" disabled .selected=${Y(!0)}>
                      ${r?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([p,h])=>u`<option value=${p} .selected=${Y(p===i)}>
                        ${h}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,i=r=>this._format(e,r)){let r=this._entity(e),o=E(r,"options"),d=r!==void 0&&r.state!=="unavailable"&&o!==void 0,l=b(r)?.state,p=d?this._offered(o,n,l):[];return this._renderList(e,t,p.map(h=>[h,i(h)]),l,d,g(r),h=>{l===void 0&&o?.includes(h)?this._call(e,"select_option",{option:h}):this._selectOption(e,h)})}_renderPeqList(e){let t=this._config?.peq_names;return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",n=>{let i=t?.[n]?.trim();return i?R(a.peqName,{name:i,slot:n}):this._format("peqSlotControl",n)})}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");if(y(e,"off"))return"Off";let t=U.filter(({kind:n})=>y(e,n));return this._crossfeedKind=t[0]?.kind??this._crossfeedKind,t.find(({role:n,value:i})=>y(this._value(n),i))?.name}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>g(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=this._entity("crossfeedTypeControl"),i=b(n)!==void 0,r=V(E(n,"options"),"off"),o=r===void 0?[]:[["Off",this._format("crossfeedTypeControl",r)]];for(let{name:d,role:l,value:p}of U){let h=this._presetOption(l,p);h!==void 0&&(!t||t.includes(d)||d===e)&&o.push([d,this._format(l,h)])}return this._renderList("crossfeed",a.crossfeed,i?o:[],e,i,this._crossfeedPending,d=>{this._chooseCrossfeed(d)})}_presetOption(e,t){return V(Ht(this._entity(e),"options"),t)}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=b(this._entity("crossfeedTypeControl")),i=U.find(f=>f.name===e),r=V(E(n,"options"),i?.kind??"off");if(e===t||r===void 0||!i&&e!=="Off")return;let o=this._wantedCrossfeed!==void 0,d=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let l=!0;(n?.state!==r||o)&&(l=await this._call("crossfeedTypeControl","select_option",{option:r}));let p=this._wantedCrossfeed===e&&this._ids===d&&this._isLive(),h=i&&this._presetOption(i.role,i.value);l&&i&&h!==void 0&&p&&await this._call(i.role,"select_option",{option:h}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=U.filter(({name:n})=>e?.includes(n)).map(({kind:n})=>n);return t.includes(this._crossfeedKind)?this._crossfeedKind:t[0]??this._crossfeedKind}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,this._selectValue("crossfeedTypeControl",y(e,"off")?this._kind():"off")}_toggleGain(){this._selectValue("gainControl",y(this._value("gainControl"),"high")?"low":"high")}};function We(s,e,t,n,i,r=g(n)){return u`<button
        type="button"
        role="switch"
        class="switch ${s}"
        aria-label=${e}
        title=${r?a.unconfirmed:e}
        aria-checked=${t?"true":"false"}
        aria-busy=${r?"true":"false"}
        ?disabled=${!n}
        @click=${i}
    >
        <span class="knob"></span>
    </button>`}function E(s,e){return s?.state==="unavailable"?void 0:Ht(s,e)}function Ht(s,e){let t=s?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function Te({peq_names:s}){if(s!==void 0){if(typeof s!="object"||s===null||Array.isArray(s))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(s)){if(!$e.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function Se(s){return{schema:[...s.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:$e.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>$e.includes(e.name)?e.name:s.computeLabel(e)}}var Ae=class extends ${getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return u`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRow("input",a.input)} ${this._renderRow("output",a.output)}`}_renderRow(e,t){return u`<div class="line ${e}">
            <span class="label" aria-hidden="true">${t}</span>
            ${this._renderChoices("pills",t,this._routes(e))}
        </div>`}};var Ut=120,se=92,oe=135,re=270,Nt=46,vn=Object.keys(a.choiceGroups),Re=class extends ${roles=[...ie,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","brightnessControl","themeControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];_turn;_wantedChoices={};static getConfigForm(){return Se(super.getConfigForm())}checkConfig(e){Te(e)}getCardSize(){return 14}getGridOptions(){return{columns:12,min_columns:9}}disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_findEntities(){super._findEntities(),this._wantedChoices={}}renderContent(e){return u`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input",a.input)} ${this._renderTiles("output",a.output)}
            ${this._renderSound()} ${this._renderDisplay()} ${this._renderAvailableChoices()}`}_renderDial(){let{range:e,shown:t,level:n,muted:i,pending:r,mute:o}=this._volumeView(),d=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),l=this._share(),[p,h]=ae(oe+l*re,se),f=r||g(o),_=S`
            ${Array.from({length:Nt},(T,z)=>{let N=z/(Nt-1),[v,j]=ae(oe+N*re,108),[le,jt]=ae(oe+N*re,z%5?112:116),Ft=e!==void 0&&N<=l;return S`<line class=${Ft?"tick lit":"tick"}
                    x1=${v} y1=${j} x2=${le} y2=${jt}></line>`})}
            <path class="arc" d=${It}></path>
            ${l>0?S`<path class="arc value" d=${It} pathLength="100"
                      stroke-dasharray="${l*100} 200"></path>`:c}
            ${e?S`<circle class="handle" cx=${p} cy=${h} r="11"></circle>
                      <circle class="grip" cx=${p} cy=${h} r="24"
                          @pointerdown=${this._startTurn}></circle>`:c}`,m=u`<svg viewBox="0 0 240 240" aria-hidden="true">${_}</svg>`;return u`<div class="dial ${e?"":"fixed"}" role="group" aria-label=${a.volume}>
            ${e&&t!==void 0?u`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${a.volume}
                      aria-valuemin=${e.min}
                      aria-valuemax=${d}
                      aria-valuenow=${t}
                      aria-valuetext=${n}
                      aria-busy=${r?"true":"false"}
                      @keydown=${this._pressKey}
                      @keyup=${this._releaseKey}
                      @blur=${this._leaveDial}
                  >
                      ${m}
                  </div>`:m}
            <div class="readout">
                <div
                    class="level ${i?"is-muted":""}"
                    aria-live=${this._drag?"off":"polite"}
                    aria-busy=${f?"true":"false"}
                    title=${f?a.unconfirmed:c}
                >
                    ${i?a.muted:n}
                </div>
                <div class="caption">
                    ${i?u`<span class="muted-level">${n}</span>`:this._muteUnknown?u`<span class="muted-level">${a.muteUnknown}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),i=this._angleOf(e);if(this._turn||!t||n===void 0||i===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let r=Math.max(t.ceiling,n),o=r>t.min?(n-t.min)/(r-t.min):0;this._turn={pointer:e.pointerId,angle:i,position:o},this._drag={value:n,top:r,range:t},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let i=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||i===void 0)return;let r=(i-t.angle+540)%360-180;if(Math.abs(r)>90)return;t.angle=i,t.position+=r/re;let{range:o,top:d}=n,l=Math.min(1,Math.max(0,t.position)),p=ee(o,o.min+l*(d-o.min)+o.step/2);this._drag={...n,value:p}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),i=e.clientY-(t.top+t.height/2);return Math.hypot(n,i)<t.width*.12?void 0:Math.atan2(i,n)*180/Math.PI}_pressKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:i}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||i===void 0))return;let r=t>0?1:-1,o=i;for(let p=0;p<Math.abs(t);p++)o=B(n,o,r)??o;let d=this._drag?.range??n,l=this._drag?.top??Math.max(n.ceiling,i);this._drag={value:o,top:l,range:d}}_releaseKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}_renderTiles(e,t){return u`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("tiles",t,this._routes(e))}
        </div>`}_renderSound(){let e=this._value("crossfeedTypeControl"),t=this._value("gainControl"),n=[this._has("peqControl")?u`<div class="panel peq-panel">
                      <span class="panel-label">${a.peq}</span>
                      ${this._renderSwitch("peqControl",a.peq)}
                  </div>`:c,this._has("peqSlotControl")?u`<div class="panel stacked">
                      <span class="panel-label">${a.preset}</span>
                      ${this._renderPeqList(a.preset)}
                  </div>`:c].filter(r=>r!==c),i=[this._has("gainControl")?u`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${y(t,"high")?"high":""}`)}
                  </div>`:c,this._has("crossfeedTypeControl")?u`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${We("crossfeed",a.crossfeed,e!==void 0&&!y(e,"off"),e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:c,this._has("filterControl")?u`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:c].filter(r=>r!==c);return n.length+i.length===0?c:u`<div class="group sound">
                  <div class="label">${a.sound}</div>
                  ${n.length?u`<div class="panels two">${n}</div>`:c}
                  ${i.length?u`<div class="panels three">${i}</div>`:c}
              </div>`}_renderDisplay(){if(!this._has("brightnessControl"))return c;let e=this._value("themeControl");return u`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${a.display}</div>
                ${e?u`<div class="subtitle">${R(a.theme,{name:this._format("themeControl",e)})}</div>`:c}
            </div>
            ${this._renderChoices("segments",a.brightness,this._optionChoices("brightnessControl"))}
        </div>`}_renderAvailableChoices(){let e=vn.filter(t=>this._has(t));return e.length===0?c:u`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${a.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${a.choicesHint}</p>
                  ${e.map(t=>this._renderChoiceGroup(t))}
              </details>`}_renderChoiceGroup(e){let t=this._isLive()?this._entity(e):void 0,n=this._wantedChoices[e]??E(t,"enabled"),i=E(t,"choices")??[],r=n!==void 0&&this._choicesUsable,o=this._present(e),d=i.map(p=>{let h=n?.includes(p)??!1,f=h&&p===o;return{label:p,active:h,pending:this._wantedChoices[e]!==void 0,usable:r&&!f,...f?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,p,!h)}}}),l=a.choiceGroups[e];return u`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${l}</div>
            ${this._renderChoices("pills",l,d)}
        </div>`}get _choicesUsable(){return!this._has("controlState")||this._value("controlState")==="available"}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let i=this._crossfeed();return U.some(r=>r.name===i)?i:void 0}let n=this._value(t[e]);return n===void 0?void 0:xe(n)}async _setChoice(e,t,n){let i=this._isLive()?this._entity(e):void 0,r=this._wantedChoices[e]??E(i,"enabled"),o=E(i,"choices"),d=this._ids[e],l=!n&&t===this._present(e);if(!r||!o||d===void 0||l||!this._choicesUsable)return;let p=this._wantedChoices,h=o.filter(f=>f===t?n:r.includes(f));p[e]=h,this.requestUpdate();try{await this.hass?.callService("topping_ble","set_enabled_choices",{choices:h},{entity_id:d})}catch{}p[e]===h&&delete p[e],this.requestUpdate()}};function ae(s,e){let t=s*Math.PI/180,n=i=>Math.round(i*100)/100;return[n(Ut+e*Math.cos(t)),n(Ut+e*Math.sin(t))]}var It=(()=>{let[s,e]=ae(oe,se),[t,n]=ae(oe+re,se);return`M${s} ${e}A${se} ${se} 0 1 1 ${t} ${n}`})();function Xe(s){if(typeof s!="object"||s===null)return;let{gain_enabled:e,gain_db:t,filters:n}=s;if(typeof e!="boolean"||!Array.isArray(n)||e&&!ke(t))return;let i={gain:e?t:0,filters:[]};for(let r of n){if(r?.enabled===!1)continue;let{enabled:o,type:d,gain_db:l,frequency_hz:p,q:h}=r??{};if(o!==!0||d!=="Peaking"&&d!=="Low shelf"&&d!=="High shelf"||!ke(l)||!ke(p)||!ke(h)||p<=0||h<=0)return;i.filters.push({type:d,gain:l,frequency:p,q:h})}return i}function ke(s){return typeof s=="number"&&Number.isFinite(s)}function bn(s,e){return s.filters.reduce((t,n)=>t+yn(n,e),s.gain)}function yn({type:s,gain:e,frequency:t,q:n},i){let r=10**(e/40),o=i/t,d=o*o,l,p;if(s==="Peaking")l=[1-d,o*r/n],p=[1-d,o/(r*n)];else{let f=Math.sqrt(r)/n*o,_=[r-d,f],m=[1-r*d,f];[l,p]=s==="Low shelf"?[_,m]:[m,_]}let h=Math.hypot(...l)/Math.hypot(...p);return 20*Math.log10(h*(s==="Peaking"?1:r))}function Vt(s,e){return Array.from({length:e},(t,n)=>bn(s,20*(2e4/20)**(n/(e-1))))}function Dt(s,e){return JSON.stringify(s)===JSON.stringify(e)}var G=240,k=84,Bt=121,Gt=[[20,"20"],[100,"100"],[1e3,"1k"],[1e4,"10k"]],Pe=class extends ${roles=[...ie,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return Se(super.getConfigForm())}checkConfig(e){Te(e)}getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return u`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderSegments("input",a.input)}
            ${this._renderSegments("output",a.output)} ${this._renderTuning()}`}_renderSegments(e,t){return u`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("segments",t,this._routes(e))}
        </div>`}_renderTuning(){let e=this._has("peqSlotControl"),t=this._has("peqControl"),n=this._renderCurve(),i=[this._renderGainChip(),this._renderCrossfeedChip()];return!e&&!t&&n===c&&i.every(r=>r===c)?c:u`<div class="group tuning">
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
            ${i.some(r=>r!==c)?u`<div class="chips">${i}</div>`:c}
        </div>`}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,y(e??this._value("gain"),"high"),e!==void 0,g(this._entity("gainControl")),()=>this._toggleGain()):c}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&!y(e,"off"),e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):c}_renderChip(e,t,n,i,r,o,d){return u`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${i?"true":"false"}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:c}
            ?disabled=${!r}
            @click=${d}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(){let e=this._entity("peqBoost")?.attributes,t=Xe(e?.left),n=Xe(e?.right);if(!t||!n)return c;let i=this._entity("peqControl")?.state==="off",d=(i?[{gain:0,filters:[]}]:Dt(t,n)?[t]:[t,n]).map(v=>Vt(v,Bt)),l=d.flat(),p=Math.max(...l),h=Math.min(...l),f=Math.max(6,Math.ceil(Math.max(p,-h)/3)*3),_=v=>k/2-v/f*(k/2-6),m=v=>Math.log10(v/20)/3*G,T=v=>ye(v,void 0,this.hass?.locale?.language),z=v=>v.map((j,le)=>`${le?"L":"M"}${(le/(Bt-1)*G).toFixed(1)} ${_(j).toFixed(1)}`).join(""),N=z(d[0]);return u`<figure class="curve ${i?"dimmed":""}">
            <svg
                viewBox="0 0 ${G} ${k}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${i?`${a.curve}: ${a.off}`:R(a.curveOf,{highest:T(p),lowest:T(h)})}
            >
                ${Gt.slice(1).map(([v])=>S`<line class="grid" x1=${m(v)} x2=${m(v)} y1="0" y2=${k}></line>`)}
                <line class="grid" x1="0" x2=${G} y1=${k/2} y2=${k/2}></line>
                <path class="area" d="${N}L${G} ${k/2}L0 ${k/2}Z"></path>
                ${d[1]?S`<path class="line second" d=${z(d[1])}></path>`:c}
                <path class="line" d=${N}></path>
            </svg>
            <span class="scale top" aria-hidden="true">+${f}</span>
            <span class="scale bottom" aria-hidden="true">−${f} dB</span>
            <figcaption aria-hidden="true">
                ${Gt.map(([v,j])=>u`<span style="--at: ${m(v)/G}">${j}</span>`)}
            </figcaption>
        </figure>`}};var Ze=class extends ${getCardSize(){return 5}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return u`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>${this._renderBar()}</div>
            ${this._renderSteps()}
            <div class="routes">
                ${this._renderRoute("input",a.input)}
                ${this._renderRoute("output",a.output)}
            </div>`}_renderRoute(e,t){return u`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderRouteList(e,t)}
        </div>`}};for(let[s,e,t]of[["topping-ble-card",Ze,"card"],["topping-ble-compact-card",Ae,"compactCard"],["topping-ble-medium-card",Pe,"mediumCard"],["topping-ble-expanded-card",Re,"expandedCard"]])customElements.get(s)||(customElements.define(s,e),window.customCards??=[],window.customCards.push({type:s,get name(){return a[t].name},get description(){return a[t].description},documentationURL:"https://github.com/RoniSeppala/ha-topping-ble",preview:!0}));var zt=()=>J(document.documentElement.lang);new MutationObserver(zt).observe(document.documentElement,{attributeFilter:["lang"]});zt();export{Ze as ToppingBleCard};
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
