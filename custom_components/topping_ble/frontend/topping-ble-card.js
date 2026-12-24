/* Generated from frontend/ by npm run build. Do not edit. */
var pe=globalThis,ue=pe.ShadowRoot&&(pe.ShadyCSS===void 0||pe.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Le=Symbol(),et=new WeakMap,X=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==Le)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(ue&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=et.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&et.set(t,e))}return e}toString(){return this.cssText}},tt=r=>new X(typeof r=="string"?r:r+"",void 0,Le),Z=(r,...e)=>{let t=r.length===1?r[0]:e.reduce((n,i,s)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+r[s+1],r[0]);return new X(t,r,Le)},nt=(r,e)=>{if(ue)r.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),i=pe.litNonce;i!==void 0&&n.setAttribute("nonce",i),n.textContent=t.cssText,r.appendChild(n)}},Me=ue?r=>r:r=>r instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return tt(t)})(r):r;var{is:Xt,defineProperty:Zt,getOwnPropertyDescriptor:Yt,getOwnPropertyNames:Jt,getOwnPropertySymbols:en,getPrototypeOf:tn}=Object,he=globalThis,it=he.trustedTypes,nn=it?it.emptyScript:"",rn=he.reactiveElementPolyfillSupport,Y=(r,e)=>r,He={toAttribute(r,e){switch(e){case Boolean:r=r?nn:null;break;case Object:case Array:r=r==null?r:JSON.stringify(r)}return r},fromAttribute(r,e){let t=r;switch(e){case Boolean:t=r!==null;break;case Number:t=r===null?null:Number(r);break;case Object:case Array:try{t=JSON.parse(r)}catch{t=null}}return t}},st=(r,e)=>!Xt(r,e),rt={attribute:!0,type:String,converter:He,reflect:!1,useDefault:!1,hasChanged:st};Symbol.metadata??=Symbol("metadata"),he.litPropertyMetadata??=new WeakMap;var $=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=rt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),i=this.getPropertyDescriptor(e,n,t);i!==void 0&&Zt(this.prototype,e,i)}}static getPropertyDescriptor(e,t,n){let{get:i,set:s}=Yt(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:i,set(o){let d=i?.call(this);s?.call(this,o),this.requestUpdate(e,d,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??rt}static _$Ei(){if(this.hasOwnProperty(Y("elementProperties")))return;let e=tn(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(Y("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Y("properties"))){let t=this.properties,n=[...Jt(t),...en(t)];for(let i of n)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,i]of t)this.elementProperties.set(n,i)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let i=this._$Eu(t,n);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let i of n)t.unshift(Me(i))}else e!==void 0&&t.push(Me(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return nt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,n);if(i!==void 0&&n.reflect===!0){let s=(n.converter?.toAttribute!==void 0?n.converter:He).toAttribute(t,n.type);this._$Em=e,s==null?this.removeAttribute(i):this.setAttribute(i,s),this._$Em=null}}_$AK(e,t){let n=this.constructor,i=n._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let s=n.getPropertyOptions(i),o=typeof s.converter=="function"?{fromAttribute:s.converter}:s.converter?.fromAttribute!==void 0?s.converter:He;this._$Em=i;let d=o.fromAttribute(t,s.type);this[i]=d??this._$Ej?.get(i)??d,this._$Em=null}}requestUpdate(e,t,n,i=!1,s){if(e!==void 0){let o=this.constructor;if(i===!1&&(s=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??st)(s,t)||n.useDefault&&n.reflect&&s===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:i,wrapped:s},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),s!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,s]of this._$Ep)this[i]=s;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[i,s]of n){let{wrapped:o}=s,d=this[i];o!==!0||this._$AL.has(i)||d===void 0||this.C(i,void 0,s,d)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};$.elementStyles=[],$.shadowRootOptions={mode:"open"},$[Y("elementProperties")]=new Map,$[Y("finalized")]=new Map,rn?.({ReactiveElement:$}),(he.reactiveElementVersions??=[]).push("2.1.2");var Ue=globalThis,ot=r=>r,fe=Ue.trustedTypes,at=fe?fe.createPolicy("lit-html",{createHTML:r=>r}):void 0,De="$lit$",w=`lit$${Math.random().toFixed(9).slice(2)}$`,Ne="?"+w,sn=`<${Ne}>`,q=document,ee=()=>q.createComment(""),te=r=>r===null||typeof r!="object"&&typeof r!="function",Ie=Array.isArray,ht=r=>Ie(r)||typeof r?.[Symbol.iterator]=="function",Ve=`[ 	
\f\r]`,J=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,dt=/-->/g,lt=/>/g,P=RegExp(`>|${Ve}(?:([^\\s"'>=/]+)(${Ve}*=${Ve}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),ct=/'/g,pt=/"/g,ft=/^(?:script|style|textarea|title)$/i,ze=r=>(e,...t)=>({_$litType$:r,strings:e,values:t}),p=ze(1),T=ze(2),kn=ze(3),y=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),ut=new WeakMap,O=q.createTreeWalker(q,129);function mt(r,e){if(!Ie(r)||!r.hasOwnProperty("raw"))throw Error("invalid template strings array");return at!==void 0?at.createHTML(e):e}var gt=(r,e)=>{let t=r.length-1,n=[],i,s=e===2?"<svg>":e===3?"<math>":"",o=J;for(let d=0;d<t;d++){let l=r[d],u,h,f=-1,b=0;for(;b<l.length&&(o.lastIndex=b,h=o.exec(l),h!==null);)b=o.lastIndex,o===J?h[1]==="!--"?o=dt:h[1]!==void 0?o=lt:h[2]!==void 0?(ft.test(h[2])&&(i=RegExp("</"+h[2],"g")),o=P):h[3]!==void 0&&(o=P):o===P?h[0]===">"?(o=i??J,f=-1):h[1]===void 0?f=-2:(f=o.lastIndex-h[2].length,u=h[1],o=h[3]===void 0?P:h[3]==='"'?pt:ct):o===pt||o===ct?o=P:o===dt||o===lt?o=J:(o=P,i=void 0);let g=o===P&&r[d+1].startsWith("/>")?" ":"";s+=o===J?l+sn:f>=0?(n.push(u),l.slice(0,f)+De+l.slice(f)+w+g):l+w+(f===-2?d:g)}return[mt(r,s+(r[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},ne=class r{constructor({strings:e,_$litType$:t},n){let i;this.parts=[];let s=0,o=0,d=e.length-1,l=this.parts,[u,h]=gt(e,t);if(this.el=r.createElement(u,n),O.currentNode=this.el.content,t===2||t===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(i=O.nextNode())!==null&&l.length<d;){if(i.nodeType===1){if(i.hasAttributes())for(let f of i.getAttributeNames())if(f.endsWith(De)){let b=h[o++],g=i.getAttribute(f).split(w),E=/([.?@])?(.*)/.exec(b);l.push({type:1,index:s,name:E[2],strings:g,ctor:E[1]==="."?ge:E[1]==="?"?ve:E[1]==="@"?_e:M}),i.removeAttribute(f)}else f.startsWith(w)&&(l.push({type:6,index:s}),i.removeAttribute(f));if(ft.test(i.tagName)){let f=i.textContent.split(w),b=f.length-1;if(b>0){i.textContent=fe?fe.emptyScript:"";for(let g=0;g<b;g++)i.append(f[g],ee()),O.nextNode(),l.push({type:2,index:++s});i.append(f[b],ee())}}}else if(i.nodeType===8)if(i.data===Ne)l.push({type:2,index:s});else{let f=-1;for(;(f=i.data.indexOf(w,f+1))!==-1;)l.push({type:7,index:s}),f+=w.length-1}s++}}static createElement(e,t){let n=q.createElement("template");return n.innerHTML=e,n}};function L(r,e,t=r,n){if(e===y)return e;let i=n!==void 0?t._$Co?.[n]:t._$Cl,s=te(e)?void 0:e._$litDirective$;return i?.constructor!==s&&(i?._$AO?.(!1),s===void 0?i=void 0:(i=new s(r),i._$AT(r,t,n)),n!==void 0?(t._$Co??=[])[n]=i:t._$Cl=i),i!==void 0&&(e=L(r,i._$AS(r,e.values),i,n)),e}var me=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,i=(e?.creationScope??q).importNode(t,!0);O.currentNode=i;let s=O.nextNode(),o=0,d=0,l=n[0];for(;l!==void 0;){if(o===l.index){let u;l.type===2?u=new B(s,s.nextSibling,this,e):l.type===1?u=new l.ctor(s,l.name,l.strings,this,e):l.type===6&&(u=new be(s,this,e)),this._$AV.push(u),l=n[++d]}o!==l?.index&&(s=O.nextNode(),o++)}return O.currentNode=q,i}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},B=class r{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,i){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=L(this,e,t),te(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==y&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):ht(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&te(this._$AH)?this._$AA.nextSibling.data=e:this.T(q.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,i=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=ne.createElement(mt(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===i)this._$AH.p(t);else{let s=new me(i,this),o=s.u(this.options);s.p(t),this.T(o),this._$AH=s}}_$AC(e){let t=ut.get(e.strings);return t===void 0&&ut.set(e.strings,t=new ne(e)),t}k(e){Ie(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,i=0;for(let s of e)i===t.length?t.push(n=new r(this.O(ee()),this.O(ee()),this,this.options)):n=t[i],n._$AI(s),i++;i<t.length&&(this._$AR(n&&n._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=ot(e).nextSibling;ot(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},M=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,i,s){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=s,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=c}_$AI(e,t=this,n,i){let s=this.strings,o=!1;if(s===void 0)e=L(this,e,t,0),o=!te(e)||e!==this._$AH&&e!==y,o&&(this._$AH=e);else{let d=e,l,u;for(e=s[0],l=0;l<s.length-1;l++)u=L(this,d[n+l],t,l),u===y&&(u=this._$AH[l]),o||=!te(u)||u!==this._$AH[l],u===c?e=c:e!==c&&(e+=(u??"")+s[l+1]),this._$AH[l]=u}o&&!i&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},ge=class extends M{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},ve=class extends M{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},_e=class extends M{constructor(e,t,n,i,s){super(e,t,n,i,s),this.type=5}_$AI(e,t=this){if((e=L(this,e,t,0)??c)===y)return;let n=this._$AH,i=e===c&&n!==c||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,s=e!==c&&(n===c||i);i&&this.element.removeEventListener(this.name,this,n),s&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},be=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){L(this,e)}},vt={M:De,P:w,A:Ne,C:1,L:gt,R:me,D:ht,V:L,I:B,H:M,N:ve,U:_e,B:ge,F:be},on=Ue.litHtmlPolyfillSupport;on?.(ne,B),(Ue.litHtmlVersions??=[]).push("3.3.3");var _t=(r,e,t)=>{let n=t?.renderBefore??e,i=n._$litPart$;if(i===void 0){let s=t?.renderBefore??null;n._$litPart$=i=new B(e.insertBefore(ee(),s),s,void 0,t??{})}return i._$AI(r),i};var Be=globalThis,S=class extends ${constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=_t(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return y}};S._$litElement$=!0,S.finalized=!0,Be.litElementHydrateSupport?.({LitElement:S});var an=Be.litElementPolyfillSupport;an?.({LitElement:S});(Be.litElementVersions??=[]).push("4.2.2");var H={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},bt=r=>(...e)=>({_$litDirective$:r,values:e}),xe=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:Bn}=vt;var xt=r=>r.strings===void 0;var dn={},yt=(r,e=dn)=>r._$AH=e;var V=bt(class extends xe{constructor(r){if(super(r),r.type!==H.PROPERTY&&r.type!==H.ATTRIBUTE&&r.type!==H.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!xt(r))throw Error("`live` bindings can only contain a single expression")}render(r){return r}update(r,[e]){if(e===y||e===c)return e;let t=r.element,n=r.name;if(r.type===H.PROPERTY){if(e===t[n])return y}else if(r.type===H.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return y}else if(r.type===H.ATTRIBUTE&&t.getAttribute(n)===e+"")return y;return yt(r),e}});var $t="topping_ble",ln={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},ye=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function wt(r){return r.endsWith("Control")}var cn=new Map(Object.entries(ln).map(([r,e])=>[e,r]));function Ct(r,e,t){let n={};for(let i of Object.values(r)){if(i?.device_id!==e||i.platform!==$t)continue;let s=i.entity_id.split(".",1)[0],o=cn.get(`${s}.${i.translation_key}`);o&&t.includes(o)&&(n[o]??=i.entity_id)}return n}function Et(r){return Object.values(r).find(e=>e?.platform===$t&&e.device_id)?.device_id}function v(r){return r&&!["unavailable","unknown",""].includes(r.state)?r:void 0}function m(r){return r?.attributes.pending===!0}var Ge={unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOn:"On",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",card:{name:"TOPPING BLE",description:"Controls a TOPPING DX5 II."},compactCard:{name:"TOPPING BLE compact",description:"Power, volume, input and output in little space."},mediumCard:{name:"TOPPING BLE medium",description:"Adds the PEQ with its curve, high gain and crossfeed."},expandedCard:{name:"TOPPING BLE expanded",description:"A full control panel with a volume dial, sound and display settings."},subtitle:"DAC & Headphone Amp",online:"Online",offline:"Not connected",preamp:"Preamp",dacMode:"DAC mode",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:"Calculated PEQ curve, between {lowest} and {highest}",left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:"{name} theme",brightness:"Display brightness",peqName:"{name} ({slot})",peqNames:"Names of the PEQ slots",choices:"Choices on the device",choicesHint:"Only the marked choices are offered on this card, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},form:{device_id:"Device",name:"Name"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:"Control is not supported with the present settings of the device: {detail}"};var Rt="TOPPING DX5 II",a=Ke(Ge,void 0),Tt=new URL(import.meta.url),un=3e4,St="en",je=1/0,kt=0,Fe=new Set;function Pt(r){return Fe.add(r),()=>Fe.delete(r)}function ie(r){let e=r&&/^[a-z]+(-[a-z0-9]+)*$/i.test(r)?r:"en";e===St&&Date.now()<je||(St=e,je=1/0,hn(e))}async function hn(r){let e=++kt,t,n=!1;if(r!=="en")try{let i=await fetch(new URL(`translations/${r}.json${Tt.search}`,Tt));i.ok?t=await i.json():n=i.status!==404}catch{n=!0}if(e===kt){je=n?Date.now()+un:1/0,Object.assign(a,Ke(Ge,t));for(let i of Fe)i()}}function Ke(r,e){return Object.fromEntries(Object.entries(r).map(([t,n])=>{let i=fn(e)&&Object.hasOwn(e,t)?e[t]:void 0;return typeof n!="string"?[t,Ke(n,i)]:[t,mn(i,n)?i:n]}))}function fn(r){return typeof r=="object"&&r!==null}function mn(r,e){return typeof r=="string"&&r.trim()!==""&&At(r)===At(e)}function At(r){return[...new Set(r.match(/\{\w+\}/g))].sort().join()}function k(r,e){return r.replace(/\{(\w+)\}/g,(t,n)=>Object.hasOwn(e,n)?e[n]:t)}function $e(r,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(r)?0:1,i={minimumFractionDigits:n,maximumFractionDigits:n},s;try{s=new Intl.NumberFormat(t,i).format(r)}catch{s=new Intl.NumberFormat("en-GB",i).format(r)}return`${s.replace("-","−")} dB`}var gn={off:["off","Off"],cPresets:["c_presets","C presets"],sPresets:["s_presets","S presets"],c1:["c1","C1: Small Room"],c2:["c2","C2: Studio"],s1:["s1","S1: Improved"],s2:["s2","S2: bs2b-Default"],s3:["s3","S3: bs2b-ChuMoy"],s4:["s4","S4: bs2b-JanMeier"],low:["low","Low"],high:["high","High"],preamp:["preamp","pre","Preamp","PRE"],dac:["dac","DAC"]};function _(r,e){return r!==void 0&&gn[e].includes(r)}function G(r,e){return r?.find(t=>_(t,e))}function we(r){return r.split(":",1)[0].replace(/^[a-z]_?\d+$/,e=>e.toUpperCase().replace("_","-"))}var Ce=["EQ1","EQ2","EQ3","EQ4","EQ5","EQ6","EQ7"],vn={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"};function Ot(r,e){return r==="input"?vn[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}function Ee(r){return typeof r=="number"&&Number.isFinite(r)?r:void 0}function j(r){return r!==void 0&&/^-?\d+(\.\d+)?$/.test(r)?Number(r)+0:void 0}function Qe(r){let e=Ee(r?.attributes.step);return e!==void 0&&e>0?e:void 0}function qt(r,e,t){let n=Math.floor((r-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function Te(r){let e=j(r?.state),t=Ee(r?.attributes.min),n=Ee(r?.attributes.max),i=Qe(r);if(e===void 0||t===void 0||n===void 0||i===void 0)return;let s=Ee(r?.attributes.effective_maximum_db),o=qt(Math.min(n,s??e),t,i);return o<t?void 0:{min:t,step:i,ceiling:o,level:e,limited:s!==void 0}}function re(r,e){let t=qt(e,r.min,r.step);return Math.max(r.min,Math.min(t,r.ceiling))}function U(r,e,t){let n=re(r,e+t*r.step);return(n-e)*t>0?n:void 0}var Lt=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function Mt(r){let e=v(r("controlState")),t=e?.state;if(e&&t!=="available"){let i=e.attributes.detail;return t==="unsupported_setting"&&typeof i=="string"&&i?k(a.unsupportedSetting,{detail:i}):Object.hasOwn(a.controlState,t??"")?a.controlState[t??""]:a.notice.unknownState}if(!e&&!Lt.some(i=>v(r(i))))return a.notice.unreachable;let n=Te(v(r("volumeControl")));if(r("volumeControl")&&!n){if(_(r("outputMode")?.state,"dac"))return a.notice.fixedVolume;if((v(r("muteControl"))??r("mute"))?.state==="on")return a.notice.muted}return Lt.some(i=>r(i)&&!v(r(i)))?(v(r("powerControl"))??r("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:r("volumeControl")&&!n?a.notice.unavailable:n&&!n.limited?a.notice.noLimit:void 0}var _n=100,F=class extends S{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=ye;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_ignoreSlider=!1;_releaseTimer;_stopTexts;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){ie(e.locale?.language);let t=Et(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e&&ie(e.locale?.language),e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let i=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&t?.formatEntityState===e?.formatEntityState&&(!i||t?.devices[i]===e?.devices[i])&&Object.values(this._ids).every((s,o)=>this._seen[o]===e?.states[s]))return;this._seen=Object.values(this._ids).map(s=>e?.states[s]),this._checkVolume(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._stopTexts=Pt(()=>this.requestUpdate()),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._stopTexts?.(),this._forgetVolume()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?Ct(this._hass.entities,e,this.roles):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(wt(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}_format(e,t){let n=this._ids[e],i=n===void 0?void 0:this._hass?.states[n];return i&&this._hass?.formatEntityState(i,t)||t}async _call(e,t,n={}){let i=this._ids[e];if(i===void 0||!this._hass)return!1;let s=i.split(".",1)[0];try{return await this._hass.callService(s,t,n,{entity_id:i}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e),i=n?.state,s=t!==i||t!==(this._requested[e]??i);if(!D(n)?.includes(t)||!s){this.requestUpdate();return}let o=this._requested;o[e]=t,await this._call(e,"select_option",{option:t}),o[e]===t&&delete o[e]}_selectValue(e,t){let n=G(D(this._entity(e)),t);n!==void 0&&this._selectOption(e,n)}_volume(){return Te(v(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._drag,n=(this._entity("outputControl")??this._entity("output"))?.state,i=n!==this._output;this._output=n,t&&(!e||i||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let s=this._request;if(s&&e?.level!==s.level){let o=e?s.targets.indexOf(e.level):-1;e&&o>=0?(s.level=e.level,s.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){this._drag&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),window.removeEventListener("pointerup",this._endGesture),this._drag=void 0,this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let i=++n.calls;this.requestUpdate();let s=await this._call("volumeControl","set_value",{value:t});this._request===n&&(!s||i===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&U(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_startGesture(e){clearTimeout(this._releaseTimer),this._ignoreSlider=!1,e.type==="pointerdown"&&(this._drag=void 0,window.addEventListener("pointerup",this._endGesture,{once:!0}))}_endGesture=()=>{clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>{this._drag=void 0},_n)};_dragVolume(e){let t=e.target,n=this._volume(),i=j(t.value);if(this._ignoreSlider||!n||i===void 0){this.requestUpdate();return}this._drag=this._drag?{...this._drag,value:i}:{value:i,top:Number(t.max),range:n}}_releaseVolume(){let e=this._drag;this._drag=void 0,this._ignoreSlider=!1,this.requestUpdate();let t=this._volume();if(!e||!t)return;let n=this._request?.target??t.level,i=re(t,e.value);e.value!==n&&i!==n&&this._setVolume(t,i)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:j(this._entity("volume")?.state),i=n===void 0?a.unknown:$e(n,Qe(e),this._hass?.locale?.language),s=N(this._entity("muteControl")),o=(s??this._entity("mute"))?.state,d=o==="on",l=t!==void 0&&(this._request!==void 0||m(e));return{range:t,shown:n,level:i,mute:s,muteState:o,muted:d,pending:l}}render(){let e=this._hass,t=this._config;if(!e||!t)return c;let n=t.device_id?e.devices[t.device_id]:void 0,i=t.name||n?.name_by_user||n?.name||Rt;if(Object.keys(this._ids).length===0)return p`<ha-card>
                <div class="content">
                    <h2 class="name">${i}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let s=this._isLive()?Mt(o=>this._entity(o)):a.notice.disconnected;return p`<ha-card>
            <div class=${this.contentClass()} @keydown=${bn}>
                ${this.renderContent(i)}
                <div class="notice" role="status" aria-live="polite">
                    ${s?p`<p>${s}</p>`:c}
                </div>
            </div>
        </ha-card>`}_renderRange(e,t,n,i){return p`<input
            type="range"
            class="grow"
            aria-label=${a.volume}
            aria-valuetext=${n}
            aria-busy=${i?"true":"false"}
            min=${e.min}
            max=${this._drag?.top??Math.max(e.ceiling,t)}
            step=${e.step}
            .value=${V(String(t))}
            @pointerdown=${this._startGesture}
            @keydown=${this._startGesture}
            @keyup=${this._endGesture}
            @blur=${this._endGesture}
            @input=${this._dragVolume}
            @change=${this._releaseVolume}
            @pointercancel=${this._cancelDrag}
            @touchcancel=${this._cancelDrag}
        />`}};function N(r){return r?.state==="on"||r?.state==="off"?r:void 0}function D(r){let e=v(r)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===r?.state)?e:void 0}function bn(r){r.repeat&&r.target.localName==="button"&&r.preventDefault()}function Se(r){let e=r.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(r.key)||r.key.length===1&&r.key!==" "&&!r.ctrlKey&&!r.metaKey)||xn(e))){r.preventDefault();try{e.showPicker()}catch{}}}function xn(r){try{return r.matches(":open")}catch{return!1}}var I=[{name:"C1",value:"c1",kind:"cPresets",role:"crossfeedCControl"},{name:"C2",value:"c2",kind:"cPresets",role:"crossfeedCControl"},{name:"S1",value:"s1",kind:"sPresets",role:"crossfeedSControl"},{name:"S2",value:"s2",kind:"sPresets",role:"crossfeedSControl"},{name:"S3",value:"s3",kind:"sPresets",role:"crossfeedSControl"},{name:"S4",value:"s4",kind:"sPresets",role:"crossfeedSControl"}];var Ht=Z`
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

    .subtitle {
        color: var(--text-secondary);
        font-size: 13px;
        line-height: 18px;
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

    .pill {
        display: inline-flex;
        align-items: center;
        box-sizing: border-box;
        max-width: 100%;
        padding-block: 0;
        padding-inline: 8px 10px;
        border-radius: 10px;
        background: var(--surface);
        color: var(--text-secondary);
        font-size: 12px;
        line-height: 20px;
        white-space: nowrap;
    }

    .label,
    .panel-label {
        color: var(--text-secondary);
        font-size: 13px;
    }

    .medium .label,
    .choices .label {
        margin-bottom: 6px;
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.08em;
        line-height: 16px;
        text-transform: uppercase;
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

    button:disabled:not([aria-pressed="true"], [aria-checked="true"]),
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

    .pills button[aria-pressed="true"],
    .tiles button[aria-pressed="true"] {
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

    .segments button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--accent) 22%, transparent);
        color: var(--text);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
    }

    .segments button[aria-pressed="true"] ha-icon {
        color: var(--accent);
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

    .off :is(.level, .segments button[aria-pressed="true"] ha-icon, .chip ha-icon) {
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
    .fill span {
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

    .medium .volume {
        gap: 10px;
    }

    .medium .volume .level {
        min-width: 64px;
        font-size: 16px;
        font-weight: 500;
        text-align: end;
    }

    .speaker {
        flex: none;
        color: var(--text-secondary);
    }

    .track {
        flex: 1;
        height: 6px;
        border-radius: 3px;
        background: var(--line);
    }

    .medium input {
        flex: 1;
        height: 42px;
    }

    .medium input::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(var(--accent), var(--accent)) 0 / var(--filled) 100% no-repeat
            var(--line);
    }

    .medium input:dir(rtl)::-webkit-slider-runnable-track {
        background-position: 100%;
    }

    .medium input::-moz-range-track {
        height: 6px;
        border-radius: 3px;
        background: var(--line);
    }

    .medium input::-moz-range-progress {
        height: 6px;
        border-radius: 3px;
        background: var(--accent);
    }

    .medium input::-webkit-slider-thumb {
        appearance: none;
        width: 20px;
        height: 20px;
        margin-top: -7px;
        border: none;
        border-radius: 50%;
        background: var(--accent);
        box-shadow: 0 1px 3px rgb(0 0 0 / 30%);
    }

    .medium input::-moz-range-thumb {
        width: 20px;
        height: 20px;
        border: none;
        border-radius: 50%;
        background: var(--accent);
        box-shadow: 0 1px 3px rgb(0 0 0 / 30%);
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

    .step {
        height: 42px;
        min-width: 52px;
        border-radius: 21px;
        background: var(--surface);
        font-weight: 500;
    }

    .step.muteControl {
        padding-block: 0;
        padding-inline: 14px 18px;
        font-size: 13px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
    }

    /* Panels of the expanded card */

    .head {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
        font-weight: 500;
    }

    .head ha-icon,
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

    .panel-label {
        color: var(--text);
        font-weight: 500;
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

        .medium .header {
            display: grid;
            grid-template-columns: auto 1fr auto;
            gap: 0 12px;
        }

        .medium .badge {
            grid-area: 1 / 1 / 3 / 2;
        }

        .medium .round {
            grid-area: 1 / 3 / 3 / 4;
        }

        .medium .header .subtitle {
            display: none;
        }

        .medium .header .pill {
            grid-area: 2 / 2;
            justify-self: start;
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
`;var se=[...ye,"samplingRate","enabledInputs","enabledOutputs"],A=class extends F{static styles=Ht;roles=se;_crossfeedKind="cPresets";_wantedCrossfeed;_has(e){return this._ids[e]!==void 0}get _power(){return(N(this._entity("powerControl"))??v(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return v(this._entity(e))?.state}_enabled(e){return C(this._entity(e),"enabled")}_offered(e,t,n){let i=this._enabled(t);return i?e.filter(s=>i.includes(we(s))||s===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=j(this._value("samplingRate")),n=this._value("input")===void 0?"inputControl":"input",i=this._value(n);return[i===void 0?void 0:this._format(n,i),t===void 0?void 0:`${this._number(t)} kHz`].filter(Boolean).join(" · ")}_number(e){try{return new Intl.NumberFormat(this.hass?.locale?.language).format(e)}catch{return String(e)}}_renderBadge(){return p`<div class="badge" aria-hidden="true">
            <ha-icon icon="mdi:audio-video"></ha-icon>
        </div>`}_renderDot(){return p`<span class="dot" aria-hidden="true"></span>`}_renderPowerButton(){return this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high";return this._renderRoundButton("muteControl",e,a.mute,t)}_renderRoundButton(e,t,n,i){if(!this._has(e))return c;let s=N(this._entity(e));return p`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${n}
            aria-pressed=${t==="on"?"true":"false"}
            aria-busy=${m(s)?"true":"false"}
            ?disabled=${!s}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${i} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{level:e,muted:t,pending:n,mute:i}=this._volumeView(),s=n||m(i);return p`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${s?"true":"false"}
            title=${s?a.unconfirmed:c}
            >${t?p`${a.muted} <span class="muted-level">${e}</span>`:e}</span
        >`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_routes(e){let t=`${e}Control`,n=this._entity(t),i=D(n),s=i?n?.state:this._value(e)??n?.state,o=s!==void 0&&!["unavailable","unknown"].includes(s);return(i??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??(o?[s]:[])).map(l=>({label:this._format(t,l),icon:Ot(e,l),active:l===s,pending:l===s&&m(n),usable:i!==void 0,choose:()=>{this._selectOption(t,l)}}))}_optionChoices(e){let t=this._entity(e);return(D(t)??[]).map(n=>({label:this._format(e,n),active:n===t?.state,pending:n===t?.state&&m(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,i=""){let s=n.length>4?Math.ceil(n.length/2):n.length||1;return p`<div
            class="${e} ${i} ${s>3?"tight":""}"
            style="--columns: ${s}"
            role="group"
            aria-label=${t}
        >
            ${n.length===0?p`<span class="empty">${a.unavailable}</span>`:n.map(o=>p`<button
                              type="button"
                              aria-pressed=${o.active?"true":"false"}
                              aria-busy=${o.pending?"true":"false"}
                              title=${o.title??c}
                              ?disabled=${!o.usable}
                              @click=${o.choose}
                          >
                              ${o.icon?p`<ha-icon icon=${o.icon} aria-hidden="true"></ha-icon>`:c}
                              <span>${o.label}</span>
                              ${e==="tiles"&&o.active?p`<ha-icon
                                        class="check"
                                        icon="mdi:check"
                                        aria-hidden="true"
                                    ></ha-icon>`:c}
                          </button>`)}
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let s=(o,d)=>({label:d,active:!1,pending:m(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[s("turn_off",a.off),s("turn_on",a.on)],`small ${e}`)}let i=N(n);return Xe(e,t,i?.state==="on",i,()=>this._toggle(e))}_renderList(e,t,n,i,s,o,d){let l=n.some(([u])=>u===i);return p`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            ?disabled=${!s}
            @keydown=${Se}
            @change=${u=>{d(u.currentTarget.value),this.requestUpdate()}}
        >
            ${l?c:p`<option value="" disabled .selected=${V(!0)}>
                      ${s?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([u,h])=>p`<option value=${u} .selected=${V(u===i)}>
                        ${h}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,i=s=>this._format(e,s)){let s=this._entity(e),o=C(s,"options"),d=s!==void 0&&s.state!=="unavailable"&&o!==void 0,l=v(s)?.state,u=d?this._offered(o,n,l):[];return this._renderList(e,t,u.map(h=>[h,i(h)]),l,d,m(s),h=>{l===void 0&&o?.includes(h)?this._call(e,"select_option",{option:h}):this._selectOption(e,h)})}_renderPeqList(e){let t=this._config?.peq_names;return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",n=>{let i=t?.[n]?.trim();return i?k(a.peqName,{name:i,slot:n}):this._format("peqSlotControl",n)})}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");if(_(e,"off"))return"Off";let t=I.filter(({kind:n})=>_(e,n));return this._crossfeedKind=t[0]?.kind??this._crossfeedKind,t.find(({role:n,value:i})=>_(this._value(n),i))?.name}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>m(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=this._entity("crossfeedTypeControl"),i=v(n)!==void 0,s=G(C(n,"options"),"off"),o=s===void 0?[]:[["Off",this._format("crossfeedTypeControl",s)]];for(let{name:d,role:l,value:u}of I){let h=this._presetOption(l,u);h!==void 0&&(!t||t.includes(d)||d===e)&&o.push([d,this._format(l,h)])}return this._renderList("crossfeed",a.crossfeed,i?o:[],e,i,this._crossfeedPending,d=>{this._chooseCrossfeed(d)})}_presetOption(e,t){return G(Vt(this._entity(e),"options"),t)}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=v(this._entity("crossfeedTypeControl")),i=I.find(f=>f.name===e),s=G(C(n,"options"),i?.kind??"off");if(e===t||s===void 0||!i&&e!=="Off")return;let o=this._wantedCrossfeed!==void 0,d=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let l=!0;(n?.state!==s||o)&&(l=await this._call("crossfeedTypeControl","select_option",{option:s}));let u=this._wantedCrossfeed===e&&this._ids===d&&this._isLive(),h=i&&this._presetOption(i.role,i.value);l&&i&&h!==void 0&&u&&await this._call(i.role,"select_option",{option:h}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=I.filter(({name:n})=>e?.includes(n)).map(({kind:n})=>n);return t.includes(this._crossfeedKind)?this._crossfeedKind:t[0]??this._crossfeedKind}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,this._selectValue("crossfeedTypeControl",_(e,"off")?this._kind():"off")}_toggleGain(){this._selectValue("gainControl",_(this._value("gainControl"),"high")?"low":"high")}};function Xe(r,e,t,n,i,s=m(n)){return p`<button
        type="button"
        role="switch"
        class="switch ${r}"
        aria-label=${e}
        title=${e}
        aria-checked=${t?"true":"false"}
        aria-busy=${s?"true":"false"}
        ?disabled=${!n}
        @click=${i}
    >
        <span class="knob"></span>
    </button>`}function C(r,e){return r?.state==="unavailable"?void 0:Vt(r,e)}function Vt(r,e){let t=r?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function ke({peq_names:r}){if(r!==void 0){if(typeof r!="object"||r===null||Array.isArray(r))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(r)){if(!Ce.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function Ae(r){return{schema:[...r.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:Ce.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>Ce.includes(e.name)?e.name:r.computeLabel(e)}}var Re=class extends A{getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return p`<div class="header">
                ${this._renderBadge()}
                <div class="titles">
                    <h2 class="name">${e}</h2>
                    <span class="status pill">${this._renderDot()}${this._stream()}</span>
                </div>
                ${this._renderPowerButton()}
            </div>
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRow("input",a.input)} ${this._renderRow("output",a.output)}`}_renderBar(){let{range:e,shown:t,level:n,pending:i}=this._volumeView();return p`<div
            class="bar ${e?"":"fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${i?"true":"false"}
        >
            ${this._renderLevel()}
            ${e&&t!==void 0?p`<div class="fill" aria-hidden="true"><span>${n}</span></div>
                      ${this._renderRange(e,t,n,i)}`:c}
        </div>`}_renderRow(e,t){return p`<div class="line ${e}">
            <span class="label" aria-hidden="true">${t}</span>
            ${this._renderChoices("pills",t,this._routes(e))}
        </div>`}};var Ut=120,oe=92,de=135,ae=270,Dt=46,yn=Object.keys(a.choiceGroups),Pe=class extends A{roles=[...se,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","brightnessControl","themeControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];_turn;_wantedChoices={};static getConfigForm(){return Ae(super.getConfigForm())}checkConfig(e){ke(e)}getCardSize(){return 14}getGridOptions(){return{columns:12,min_columns:9}}disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_findEntities(){super._findEntities(),this._wantedChoices={}}contentClass(){return`${super.contentClass()} expanded`}renderContent(e){return p`<div class="header">
                ${this._renderBadge()}
                <div class="titles">
                    <h2 class="name">${e}</h2>
                    <div class="status subtitle">${this._renderDot()}${this._status()}</div>
                </div>
                ${this._has("powerControl")?this._renderSwitch("powerControl",a.power):c}
            </div>
            ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input",a.input,"mdi:login-variant")}
            ${this._renderTiles("output",a.output,"mdi:export")} ${this._renderSound()}
            ${this._renderDisplay()} ${this._renderAvailableChoices()}`}_status(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=this._value("outputMode"),n=_(t,"preamp")?a.preamp:_(t,"dac")?a.dacMode:void 0;return[a.online,n].filter(Boolean).join(" · ")}_renderDial(){let{range:e,shown:t,level:n,muted:i,pending:s,mute:o}=this._volumeView(),d=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),l=this._share(),[u,h]=le(de+l*ae,oe),f=s||m(o),b=T`
            ${Array.from({length:Dt},(E,Q)=>{let z=Q/(Dt-1),[x,W]=le(de+z*ae,108),[ce,Qt]=le(de+z*ae,Q%5?112:116),Wt=e!==void 0&&z<=l;return T`<line class=${Wt?"tick lit":"tick"}
                    x1=${x} y1=${W} x2=${ce} y2=${Qt}></line>`})}
            <path class="arc" d=${It}></path>
            ${l>0?T`<path class="arc value" d=${It} pathLength="100"
                      stroke-dasharray="${l*100} 200"></path>`:c}
            ${e?T`<circle class="handle" cx=${u} cy=${h} r="11"></circle>
                      <circle class="grip" cx=${u} cy=${h} r="24"
                          @pointerdown=${this._startTurn}></circle>`:c}`,g=p`<svg viewBox="0 0 240 240" aria-hidden="true">${b}</svg>`;return p`<div class="dial ${e?"":"fixed"}" role="group" aria-label=${a.volume}>
            ${e&&t!==void 0?p`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${a.volume}
                      aria-valuemin=${e.min}
                      aria-valuemax=${d}
                      aria-valuenow=${t}
                      aria-valuetext=${n}
                      aria-busy=${s?"true":"false"}
                      @keydown=${this._pressKey}
                      @keyup=${this._releaseKey}
                      @blur=${this._leaveDial}
                  >
                      ${g}
                  </div>`:g}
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
                    ${i?p`<span class="muted-level">${n}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),i=this._angleOf(e);if(this._turn||!t||n===void 0||i===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let s=Math.max(t.ceiling,n),o=s>t.min?(n-t.min)/(s-t.min):0;this._turn={pointer:e.pointerId,angle:i,position:o},this._drag={value:n,top:s,range:t},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let i=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||i===void 0)return;let s=(i-t.angle+540)%360-180;if(Math.abs(s)>90)return;t.angle=i,t.position+=s/ae;let{range:o,top:d}=n,l=Math.min(1,Math.max(0,t.position)),u=re(o,o.min+l*(d-o.min)+o.step/2);this._drag={...n,value:u}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),i=e.clientY-(t.top+t.height/2);return Math.hypot(n,i)<t.width*.12?void 0:Math.atan2(i,n)*180/Math.PI}_pressKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:i}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||i===void 0))return;let s=t>0?1:-1,o=i;for(let u=0;u<Math.abs(t);u++)o=U(n,o,s)??o;let d=this._drag?.range??n,l=this._drag?.top??Math.max(n.ceiling,i);this._drag={value:o,top:l,range:d}}_releaseKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}_renderSteps(){let{range:e,shown:t,mute:n}=this._volumeView(),i=(s,o,d)=>p`<button
                type="button"
                class="step ${o}"
                aria-label=${d}
                title=${d}
                ?disabled=${!e}
                aria-disabled=${!e||t===void 0||U(e,t,s)===void 0?"true":"false"}
                @click=${()=>this._stepVolume(s)}
            >
                <ha-icon icon="mdi:${o}" aria-hidden="true"></ha-icon>
            </button>`;return p`<div class="steps">
            ${this._has("volumeControl")?i(-1,"minus",a.volumeDown):c}
            ${this._has("muteControl")?p`<button
                      type="button"
                      class="step muteControl"
                      aria-pressed=${n?.state==="on"?"true":"false"}
                      aria-busy=${m(n)?"true":"false"}
                      ?disabled=${!n}
                      @click=${()=>this._toggle("muteControl")}
                  >
                      <ha-icon
                          icon=${n?.state==="on"?"mdi:volume-off":"mdi:volume-high"}
                          aria-hidden="true"
                      ></ha-icon
                      >${a.mute}
                  </button>`:c}
            ${this._has("volumeControl")?i(1,"plus",a.volumeUp):c}
        </div>`}_renderTiles(e,t,n){return p`<div class="group ${e}">
            ${Nt(n,t)}
            ${this._renderChoices("tiles",t,this._routes(e))}
        </div>`}_renderSound(){let e=this._value("crossfeedTypeControl"),t=this._value("gainControl"),n=[this._has("peqControl")?p`<div class="panel peq-panel">
                      <span class="panel-label">${a.peq}</span>
                      ${this._renderSwitch("peqControl",a.peq)}
                  </div>`:c,this._has("peqSlotControl")?p`<div class="panel stacked">
                      <span class="panel-label">${a.preset}</span>
                      ${this._renderPeqList(a.preset)}
                  </div>`:c].filter(s=>s!==c),i=[this._has("gainControl")?p`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${_(t,"high")?"high":""}`)}
                  </div>`:c,this._has("crossfeedTypeControl")?p`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${Xe("crossfeed",a.crossfeed,e!==void 0&&!_(e,"off"),e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:c,this._has("filterControl")?p`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:c].filter(s=>s!==c);return n.length+i.length===0?c:p`<div class="group sound">
                  ${Nt("mdi:equalizer",a.sound)}
                  ${n.length?p`<div class="panels two">${n}</div>`:c}
                  ${i.length?p`<div class="panels three">${i}</div>`:c}
              </div>`}_renderDisplay(){if(!this._has("brightnessControl"))return c;let e=this._value("themeControl");return p`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${a.display}</div>
                ${e?p`<div class="subtitle">${k(a.theme,{name:this._format("themeControl",e)})}</div>`:c}
            </div>
            ${this._renderChoices("segments",a.brightness,this._optionChoices("brightnessControl"))}
        </div>`}_renderAvailableChoices(){let e=yn.filter(t=>this._has(t));return e.length===0?c:p`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${a.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${a.choicesHint}</p>
                  ${e.map(t=>this._renderChoiceGroup(t))}
              </details>`}_renderChoiceGroup(e){let t=this._isLive()?this._entity(e):void 0,n=this._wantedChoices[e]??C(t,"enabled"),i=C(t,"choices")??[],s=n!==void 0&&(!this._has("controlState")||this._value("controlState")==="available"),o=this._present(e),d=i.map(u=>{let h=n?.includes(u)??!1,f=h&&u===o;return{label:u,active:h,pending:this._wantedChoices[e]!==void 0,usable:s&&!f,...f?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,u,!h)}}}),l=a.choiceGroups[e];return p`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${l}</div>
            ${this._renderChoices("pills",l,d)}
        </div>`}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let i=this._crossfeed();return I.some(s=>s.name===i)?i:void 0}let n=this._value(t[e]);return n===void 0?void 0:we(n)}async _setChoice(e,t,n){let i=this._isLive()?this._entity(e):void 0,s=this._wantedChoices[e]??C(i,"enabled"),o=C(i,"choices"),d=this._ids[e];if(!s||!o||d===void 0||!n&&t===this._present(e))return;let l=this._wantedChoices,u=o.filter(h=>h===t?n:s.includes(h));l[e]=u,this.requestUpdate();try{await this.hass?.callService("topping_ble","set_enabled_choices",{choices:u},{entity_id:d})}catch{}l[e]===u&&delete l[e],this.requestUpdate()}};function Nt(r,e){return p`<div class="head"><ha-icon icon=${r} aria-hidden="true"></ha-icon>${e}</div>`}function le(r,e){let t=r*Math.PI/180,n=i=>Math.round(i*100)/100;return[n(Ut+e*Math.cos(t)),n(Ut+e*Math.sin(t))]}var It=(()=>{let[r,e]=le(de,oe),[t,n]=le(de+ae,oe);return`M${r} ${e}A${oe} ${oe} 0 1 1 ${t} ${n}`})();function Ze(r){if(typeof r!="object"||r===null)return;let{gain_enabled:e,gain_db:t,filters:n}=r;if(typeof e!="boolean"||!Array.isArray(n)||e&&!Oe(t))return;let i={gain:e?t:0,filters:[]};for(let s of n){if(s?.enabled===!1)continue;let{enabled:o,type:d,gain_db:l,frequency_hz:u,q:h}=s??{};if(o!==!0||d!=="Peaking"&&d!=="Low shelf"&&d!=="High shelf"||!Oe(l)||!Oe(u)||!Oe(h)||u<=0||h<=0)return;i.filters.push({type:d,gain:l,frequency:u,q:h})}return i}function Oe(r){return typeof r=="number"&&Number.isFinite(r)}function $n(r,e){return r.filters.reduce((t,n)=>t+wn(n,e),r.gain)}function wn({type:r,gain:e,frequency:t,q:n},i){let s=10**(e/40),o=i/t,d=o*o,l,u;if(r==="Peaking")l=[1-d,o*s/n],u=[1-d,o/(s*n)];else{let f=Math.sqrt(s)/n*o,b=[s-d,f],g=[1-s*d,f];[l,u]=r==="Low shelf"?[b,g]:[g,b]}let h=Math.hypot(...l)/Math.hypot(...u);return 20*Math.log10(h*(r==="Peaking"?1:s))}function zt(r,e){return Array.from({length:e},(t,n)=>$n(r,20*(2e4/20)**(n/(e-1))))}function Bt(r,e){return JSON.stringify(r)===JSON.stringify(e)}var K=240,R=84,Gt=121,jt=[[20,"20"],[100,"100"],[1e3,"1k"],[1e4,"10k"]],qe=class extends A{roles=[...se,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return Ae(super.getConfigForm())}checkConfig(e){ke(e)}getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:9}}contentClass(){return`${super.contentClass()} medium`}renderContent(e){return p`<div class="header">
                ${this._renderBadge()}
                <div class="titles">
                    <h2 class="name">${e}</h2>
                    <div class="subtitle">${a.subtitle}</div>
                </div>
                <span class="status pill">${this._renderDot()}${this._stream()}</span>
                ${this._renderPowerButton()}
            </div>
            ${this._renderVolume()} ${this._renderSegments("input",a.input)}
            ${this._renderSegments("output",a.output)} ${this._renderTuning()}`}_renderVolume(){let{range:e,shown:t,level:n,pending:i}=this._volumeView(),s=this._share();return p`<div
            class="volume"
            role="group"
            aria-label=${a.volume}
            style="--filled: calc(10px + (100% - 20px) * ${s})"
        >
            <ha-icon class="speaker" icon="mdi:volume-medium" aria-hidden="true"></ha-icon>
            ${e&&t!==void 0?this._renderRange(e,t,n,i):p`<div class="track"></div>`}
            ${this._renderLevel()} ${this._renderMuteButton()}
        </div>`}_renderSegments(e,t){return p`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("segments",t,this._routes(e))}
        </div>`}_renderTuning(){let e=this._has("peqSlotControl"),t=this._has("peqControl"),n=this._renderCurve(),i=[this._renderGainChip(),this._renderCrossfeedChip()];return!e&&!t&&n===c&&i.every(s=>s===c)?c:p`<div class="group tuning">
            <div class="label">${a.tuning}</div>
            ${e||t||n!==c?p`<div class="peq">
                      ${e||t?p`<div class="field">
                                <div class="field-head">
                                    <span>${e?a.peqProfile:a.peq}</span>
                                    ${t?this._renderSwitch("peqControl",a.peq):c}
                                </div>
                                ${e?this._renderPeqList(a.peqProfile):c}
                            </div>`:c}
                      ${n}
                  </div>`:c}
            ${i.some(s=>s!==c)?p`<div class="chips">${i}</div>`:c}
        </div>`}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,_(e??this._value("gain"),"high"),e!==void 0,m(this._entity("gainControl")),()=>this._toggleGain()):c}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&!_(e,"off"),e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):c}_renderChip(e,t,n,i,s,o,d){return p`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${i?"true":"false"}
            aria-busy=${o?"true":"false"}
            ?disabled=${!s}
            @click=${d}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(){let e=this._entity("peqBoost")?.attributes,t=Ze(e?.left),n=Ze(e?.right);if(!t||!n)return c;let i=this._entity("peqControl")?.state==="off",d=(i?[{gain:0,filters:[]}]:Bt(t,n)?[t]:[t,n]).map(x=>zt(x,Gt)),l=d.flat(),u=Math.max(...l),h=Math.min(...l),f=Math.max(6,Math.ceil(Math.max(u,-h)/3)*3),b=x=>R/2-x/f*(R/2-6),g=x=>Math.log10(x/20)/3*K,E=x=>$e(x,void 0,this.hass?.locale?.language),Q=x=>x.map((W,ce)=>`${ce?"L":"M"}${(ce/(Gt-1)*K).toFixed(1)} ${b(W).toFixed(1)}`).join(""),z=Q(d[0]);return p`<figure class="curve ${i?"dimmed":""}">
            <svg
                viewBox="0 0 ${K} ${R}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${i?`${a.curve}: ${a.off}`:k(a.curveOf,{highest:E(u),lowest:E(h)})}
            >
                ${jt.slice(1).map(([x])=>T`<line class="grid" x1=${g(x)} x2=${g(x)} y1="0" y2=${R}></line>`)}
                <line class="grid" x1="0" x2=${K} y1=${R/2} y2=${R/2}></line>
                <path class="area" d="${z}L${K} ${R/2}L0 ${R/2}Z"></path>
                ${d[1]?T`<path class="line second" d=${Q(d[1])}></path>`:c}
                <path class="line" d=${z}></path>
            </svg>
            <span class="scale top" aria-hidden="true">+${f}</span>
            <span class="scale bottom" aria-hidden="true">−${f} dB</span>
            <figcaption aria-hidden="true">
                ${jt.map(([x,W])=>p`<span style="--at: ${g(x)/K}">${W}</span>`)}
            </figcaption>
        </figure>`}};var Ft=Z`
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
`;var Je=class extends F{static styles=Ft;getCardSize(){return 6}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return p`${this._renderHeader(e)} ${this._renderVolume()}
            <div class="routes">
                ${this._renderRoute("input",a.input)}
                ${this._renderRoute("output",a.output)}
            </div>`}_renderHeader(e){let t=N(this._entity("powerControl")),n=(t??this._entity("power"))?.state,i=n==="on"?a.powerOn:n==="off"?a.powerOff:a.unknown;return p`<div class="row">
            <div class="grow">
                <h2 class="name">${e}</h2>
                <div class="status secondary">
                    <span class="visually-hidden">${a.power}: </span>${i}
                    ${Ye(m(t))}
                </div>
            </div>
            ${t?this._renderToggle("powerControl",t,a.power,"mdi:power"):c}
        </div>`}_renderToggle(e,t,n,i){return p`<button
            type="button"
            class=${e}
            aria-label=${n}
            title=${n}
            aria-pressed=${t.state==="on"?"true":"false"}
            aria-busy=${m(t)?"true":"false"}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${i} aria-hidden="true"></ha-icon>
        </button>`}_renderVolume(){let{range:e,shown:t,level:n,mute:i,muteState:s,muted:o,pending:d}=this._volumeView();return p`<div class="volume" role="group" aria-label=${a.volume}>
            <div class="row">
                <div class="grow">
                    <div class="secondary">
                        ${a.volume}${o?p` <span class="muted-level">${n}</span>`:c}
                        ${Ye(d||m(i))}
                    </div>
                    <div class="level" aria-live=${this._drag?"off":"polite"}>${o?p`<ha-icon icon="mdi:volume-off" aria-hidden="true"></ha-icon
                                  >${a.muted}`:n}</div>
                    ${o||s==="off"?c:p`<div class="mute-text secondary">${a.muteUnknown}</div>`}
                </div>
                ${i?this._renderToggle("muteControl",i,a.mute,i.state==="on"?"mdi:volume-off":"mdi:volume-high"):c}
            </div>
            ${e&&t!==void 0?this._renderSlider(e,t,n,d):c}
        </div>`}_renderSlider(e,t,n,i){let s=(o,d,l)=>p`<button
                type="button"
                class=${d}
                aria-label=${l}
                title=${l}
                aria-disabled=${U(e,t,o)===void 0?"true":"false"}
                @click=${()=>this._stepVolume(o)}
            >
                <ha-icon icon="mdi:${d}" aria-hidden="true"></ha-icon>
            </button>`;return p`<div class="row slider">
            ${s(-1,"minus",a.volumeDown)}
            ${this._renderRange(e,t,n,i)}
            ${s(1,"plus",a.volumeUp)}
        </div>`}_renderRoute(e,t){let n=`${e}Control`,i=this._entity(n),s=D(i);if(!s){let d=v(this._entity(e))?.state;return p`<div class=${e}>
                <div class="secondary">${t}</div>
                <div class="value">
                    ${d===void 0?a.unknown:this._format(e,d)}
                </div>
            </div>`}let o=m(i);return p`<div class=${e}>
            <div class="secondary">
                <label for=${e}>${t}</label> ${Ye(o)}
            </div>
            <select
                id=${e}
                aria-busy=${o?"true":"false"}
                @keydown=${Se}
                @change=${d=>this._selectOption(n,d.currentTarget.value)}
            >
                ${s.map(d=>p`<option
                            value=${d}
                            .selected=${V(d===i?.state)}
                        >
                            ${this._format(n,d)}
                        </option>`)}
            </select>
        </div>`}};function Ye(r){return r?p`<span class="unconfirmed">${a.unconfirmed}</span>`:c}for(let[r,e,t]of[["topping-ble-card",Je,"card"],["topping-ble-compact-card",Re,"compactCard"],["topping-ble-medium-card",qe,"mediumCard"],["topping-ble-expanded-card",Pe,"expandedCard"]])customElements.get(r)||(customElements.define(r,e),window.customCards??=[],window.customCards.push({type:r,get name(){return a[t].name},get description(){return a[t].description},documentationURL:"https://github.com/RoniSeppala/ha-topping-ble",preview:!0}));var Kt=()=>ie(document.documentElement.lang);new MutationObserver(Kt).observe(document.documentElement,{attributeFilter:["lang"]});Kt();export{Je as ToppingBleCard};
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
