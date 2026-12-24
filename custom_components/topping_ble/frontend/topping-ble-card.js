/* Generated from frontend/ by npm run build. Do not edit. */
var ye=globalThis,xe=ye.ShadowRoot&&(ye.ShadyCSS===void 0||ye.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,tt=Symbol(),Lt=new WeakMap,ie=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==tt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(xe&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=Lt.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&Lt.set(t,e))}return e}toString(){return this.cssText}},Ot=i=>new ie(typeof i=="string"?i:i+"",void 0,tt),nt=(i,...e)=>{let t=i.length===1?i[0]:e.reduce((n,s,r)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+i[r+1],i[0]);return new ie(t,i,tt)},Mt=(i,e)=>{if(xe)i.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),s=ye.litNonce;s!==void 0&&n.setAttribute("nonce",s),n.textContent=t.cssText,i.appendChild(n)}},it=xe?i=>i:i=>i instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return Ot(t)})(i):i;var{is:Nn,defineProperty:Un,getOwnPropertyDescriptor:In,getOwnPropertyNames:Dn,getOwnPropertySymbols:Bn,getPrototypeOf:Vn}=Object,$e=globalThis,Ht=$e.trustedTypes,Gn=Ht?Ht.emptyScript:"",zn=$e.reactiveElementPolyfillSupport,se=(i,e)=>i,st={toAttribute(i,e){switch(e){case Boolean:i=i?Gn:null;break;case Object:case Array:i=i==null?i:JSON.stringify(i)}return i},fromAttribute(i,e){let t=i;switch(e){case Boolean:t=i!==null;break;case Number:t=i===null?null:Number(i);break;case Object:case Array:try{t=JSON.parse(i)}catch{t=null}}return t}},Nt=(i,e)=>!Nn(i,e),Ft={attribute:!0,type:String,converter:st,reflect:!1,useDefault:!1,hasChanged:Nt};Symbol.metadata??=Symbol("metadata"),$e.litPropertyMetadata??=new WeakMap;var q=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=Ft){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),s=this.getPropertyDescriptor(e,n,t);s!==void 0&&Un(this.prototype,e,s)}}static getPropertyDescriptor(e,t,n){let{get:s,set:r}=In(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:s,set(o){let d=s?.call(this);r?.call(this,o),this.requestUpdate(e,d,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Ft}static _$Ei(){if(this.hasOwnProperty(se("elementProperties")))return;let e=Vn(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(se("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(se("properties"))){let t=this.properties,n=[...Dn(t),...Bn(t)];for(let s of n)this.createProperty(s,t[s])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,s]of t)this.elementProperties.set(n,s)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let s=this._$Eu(t,n);s!==void 0&&this._$Eh.set(s,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let s of n)t.unshift(it(s))}else e!==void 0&&t.push(it(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Mt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),s=this.constructor._$Eu(e,n);if(s!==void 0&&n.reflect===!0){let r=(n.converter?.toAttribute!==void 0?n.converter:st).toAttribute(t,n.type);this._$Em=e,r==null?this.removeAttribute(s):this.setAttribute(s,r),this._$Em=null}}_$AK(e,t){let n=this.constructor,s=n._$Eh.get(e);if(s!==void 0&&this._$Em!==s){let r=n.getPropertyOptions(s),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:st;this._$Em=s;let d=o.fromAttribute(t,r.type);this[s]=d??this._$Ej?.get(s)??d,this._$Em=null}}requestUpdate(e,t,n,s=!1,r){if(e!==void 0){let o=this.constructor;if(s===!1&&(r=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??Nt)(r,t)||n.useDefault&&n.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:s,wrapped:r},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),r!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),s===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,r]of this._$Ep)this[s]=r;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[s,r]of n){let{wrapped:o}=r,d=this[s];o!==!0||this._$AL.has(s)||d===void 0||this.C(s,void 0,r,d)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};q.elementStyles=[],q.shadowRootOptions={mode:"open"},q[se("elementProperties")]=new Map,q[se("finalized")]=new Map,zn?.({ReactiveElement:q}),($e.reactiveElementVersions??=[]).push("2.1.2");var ot=globalThis,Ut=i=>i,we=ot.trustedTypes,It=we?we.createPolicy("lit-html",{createHTML:i=>i}):void 0,at="$lit$",R=`lit$${Math.random().toFixed(9).slice(2)}$`,dt="?"+R,jn=`<${dt}>`,B=document,oe=()=>B.createComment(""),ae=i=>i===null||typeof i!="object"&&typeof i!="function",lt=Array.isArray,jt=i=>lt(i)||typeof i?.[Symbol.iterator]=="function",rt=`[ 	
\f\r]`,re=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Dt=/-->/g,Bt=/>/g,I=RegExp(`>|${rt}(?:([^\\s"'>=/]+)(${rt}*=${rt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Vt=/'/g,Gt=/"/g,Kt=/^(?:script|style|textarea|title)$/i,ct=i=>(e,...t)=>({_$litType$:i,strings:e,values:t}),c=ct(1),T=ct(2),Ri=ct(3),C=Symbol.for("lit-noChange"),u=Symbol.for("lit-nothing"),zt=new WeakMap,D=B.createTreeWalker(B,129);function Qt(i,e){if(!lt(i)||!i.hasOwnProperty("raw"))throw Error("invalid template strings array");return It!==void 0?It.createHTML(e):e}var Wt=(i,e)=>{let t=i.length-1,n=[],s,r=e===2?"<svg>":e===3?"<math>":"",o=re;for(let d=0;d<t;d++){let l=i[d],p,h,f=-1,g=0;for(;g<l.length&&(o.lastIndex=g,h=o.exec(l),h!==null);)g=o.lastIndex,o===re?h[1]==="!--"?o=Dt:h[1]!==void 0?o=Bt:h[2]!==void 0?(Kt.test(h[2])&&(s=RegExp("</"+h[2],"g")),o=I):h[3]!==void 0&&(o=I):o===I?h[0]===">"?(o=s??re,f=-1):h[1]===void 0?f=-2:(f=o.lastIndex-h[2].length,p=h[1],o=h[3]===void 0?I:h[3]==='"'?Gt:Vt):o===Gt||o===Vt?o=I:o===Dt||o===Bt?o=re:(o=I,s=void 0);let v=o===I&&i[d+1].startsWith("/>")?" ":"";r+=o===re?l+jn:f>=0?(n.push(p),l.slice(0,f)+at+l.slice(f)+R+v):l+R+(f===-2?d:v)}return[Qt(i,r+(i[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},de=class i{constructor({strings:e,_$litType$:t},n){let s;this.parts=[];let r=0,o=0,d=e.length-1,l=this.parts,[p,h]=Wt(e,t);if(this.el=i.createElement(p,n),D.currentNode=this.el.content,t===2||t===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(s=D.nextNode())!==null&&l.length<d;){if(s.nodeType===1){if(s.hasAttributes())for(let f of s.getAttributeNames())if(f.endsWith(at)){let g=h[o++],v=s.getAttribute(f).split(R),k=/([.?@])?(.*)/.exec(g);l.push({type:1,index:r,name:k[2],strings:v,ctor:k[1]==="."?Ee:k[1]==="?"?ke:k[1]==="@"?Te:G}),s.removeAttribute(f)}else f.startsWith(R)&&(l.push({type:6,index:r}),s.removeAttribute(f));if(Kt.test(s.tagName)){let f=s.textContent.split(R),g=f.length-1;if(g>0){s.textContent=we?we.emptyScript:"";for(let v=0;v<g;v++)s.append(f[v],oe()),D.nextNode(),l.push({type:2,index:++r});s.append(f[g],oe())}}}else if(s.nodeType===8)if(s.data===dt)l.push({type:2,index:r});else{let f=-1;for(;(f=s.data.indexOf(R,f+1))!==-1;)l.push({type:7,index:r}),f+=R.length-1}r++}}static createElement(e,t){let n=B.createElement("template");return n.innerHTML=e,n}};function V(i,e,t=i,n){if(e===C)return e;let s=n!==void 0?t._$Co?.[n]:t._$Cl,r=ae(e)?void 0:e._$litDirective$;return s?.constructor!==r&&(s?._$AO?.(!1),r===void 0?s=void 0:(s=new r(i),s._$AT(i,t,n)),n!==void 0?(t._$Co??=[])[n]=s:t._$Cl=s),s!==void 0&&(e=V(i,s._$AS(i,e.values),s,n)),e}var Ce=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,s=(e?.creationScope??B).importNode(t,!0);D.currentNode=s;let r=D.nextNode(),o=0,d=0,l=n[0];for(;l!==void 0;){if(o===l.index){let p;l.type===2?p=new Q(r,r.nextSibling,this,e):l.type===1?p=new l.ctor(r,l.name,l.strings,this,e):l.type===6&&(p=new Se(r,this,e)),this._$AV.push(p),l=n[++d]}o!==l?.index&&(r=D.nextNode(),o++)}return D.currentNode=B,s}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},Q=class i{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,s){this.type=2,this._$AH=u,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=V(this,e,t),ae(e)?e===u||e==null||e===""?(this._$AH!==u&&this._$AR(),this._$AH=u):e!==this._$AH&&e!==C&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):jt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==u&&ae(this._$AH)?this._$AA.nextSibling.data=e:this.T(B.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,s=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=de.createElement(Qt(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===s)this._$AH.p(t);else{let r=new Ce(s,this),o=r.u(this.options);r.p(t),this.T(o),this._$AH=r}}_$AC(e){let t=zt.get(e.strings);return t===void 0&&zt.set(e.strings,t=new de(e)),t}k(e){lt(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,s=0;for(let r of e)s===t.length?t.push(n=new i(this.O(oe()),this.O(oe()),this,this.options)):n=t[s],n._$AI(r),s++;s<t.length&&(this._$AR(n&&n._$AB.nextSibling,s),t.length=s)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=Ut(e).nextSibling;Ut(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},G=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,s,r){this.type=1,this._$AH=u,this._$AN=void 0,this.element=e,this.name=t,this._$AM=s,this.options=r,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=u}_$AI(e,t=this,n,s){let r=this.strings,o=!1;if(r===void 0)e=V(this,e,t,0),o=!ae(e)||e!==this._$AH&&e!==C,o&&(this._$AH=e);else{let d=e,l,p;for(e=r[0],l=0;l<r.length-1;l++)p=V(this,d[n+l],t,l),p===C&&(p=this._$AH[l]),o||=!ae(p)||p!==this._$AH[l],p===u?e=u:e!==u&&(e+=(p??"")+r[l+1]),this._$AH[l]=p}o&&!s&&this.j(e)}j(e){e===u?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},Ee=class extends G{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===u?void 0:e}},ke=class extends G{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==u)}},Te=class extends G{constructor(e,t,n,s,r){super(e,t,n,s,r),this.type=5}_$AI(e,t=this){if((e=V(this,e,t,0)??u)===C)return;let n=this._$AH,s=e===u&&n!==u||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,r=e!==u&&(n===u||s);s&&this.element.removeEventListener(this.name,this,n),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},Se=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){V(this,e)}},Yt={M:at,P:R,A:dt,C:1,L:Wt,R:Ce,D:jt,V,I:Q,H:G,N:ke,U:Te,B:Ee,F:Se},Kn=ot.litHtmlPolyfillSupport;Kn?.(de,Q),(ot.litHtmlVersions??=[]).push("3.3.3");var Xt=(i,e,t)=>{let n=t?.renderBefore??e,s=n._$litPart$;if(s===void 0){let r=t?.renderBefore??null;n._$litPart$=s=new Q(e.insertBefore(oe(),r),r,void 0,t??{})}return s._$AI(i),s};var ut=globalThis,M=class extends q{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=Xt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return C}};M._$litElement$=!0,M.finalized=!0,ut.litElementHydrateSupport?.({LitElement:M});var Qn=ut.litElementPolyfillSupport;Qn?.({LitElement:M});(ut.litElementVersions??=[]).push("4.2.2");var z={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Jt=i=>(...e)=>({_$litDirective$:i,values:e}),Ae=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:ji}=Yt;var Zt=i=>i.strings===void 0;var Wn={},en=(i,e=Wn)=>i._$AH=e;var H=Jt(class extends Ae{constructor(i){if(super(i),i.type!==z.PROPERTY&&i.type!==z.ATTRIBUTE&&i.type!==z.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Zt(i))throw Error("`live` bindings can only contain a single expression")}render(i){return i}update(i,[e]){if(e===C||e===u)return e;let t=i.element,n=i.name;if(i.type===z.PROPERTY){if(e===t[n])return C}else if(i.type===z.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return C}else if(i.type===z.ATTRIBUTE&&t.getAttribute(n)===e+"")return C;return en(i),e}});var tn="topping_ble",Yn={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",buttonAControl:"button.button_a",buttonBControl:"button.button_b",sceneC1Control:"button.scene_c1",sceneC2Control:"button.scene_c2",buttonAFunction:"select.remote_a_key_function_control",buttonBFunction:"select.remote_b_key_function_control",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},qe=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function nn(i){return i.endsWith("Control")}var Xn=new Map(Object.entries(Yn).map(([i,e])=>[e,i]));function sn(i,e,t){let n={};for(let s of Object.values(i)){if(s?.device_id!==e||s.platform!==tn)continue;let r=s.entity_id.split(".",1)[0],o=Xn.get(`${r}.${s.translation_key}`);o&&t.includes(o)&&(n[o]??=s.entity_id)}return n}function rn(i){return Object.values(i).find(e=>e?.platform===tn&&e.device_id)?.device_id}function b(i){return i&&!["unavailable","unknown",""].includes(i.state)?i:void 0}function x(i){return i?.attributes.pending===!0}var pt={unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",card:{name:"TOPPING BLE",description:"Controls a TOPPING DX5 II."},compactCard:{name:"TOPPING BLE compact",description:"Power, volume, input and output in little space."},mediumCard:{name:"TOPPING BLE medium",description:"Adds the PEQ with its curve, high gain and crossfeed."},expandedCard:{name:"TOPPING BLE expanded",description:"A full control panel with a volume dial, sound and display settings."},dialCard:{name:"TOPPING BLE dial",description:"A large volume dial with power and mute."},remoteCard:{name:"TOPPING BLE remote",description:"Works like a remote control, with the buttons A, B, C1 and C2."},peqCard:{name:"TOPPING BLE PEQ",description:"Shows and changes the filters of the active PEQ slot, and shows the input level."},offline:"Not connected",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:"Calculated PEQ curve, between {lowest} and {highest}",left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:"{name} theme",brightness:"Display brightness",peqName:"{name} ({slot})",peqNames:"Names of the PEQ slots",actions:{title:"Buttons of the remote control",scene:"Scene",hint:"A scene takes about five seconds. A press can be refused, because it can recall a louder level.",pressing:"Waiting for the device to run the function of the button.",recalling:"The device is recalling the scene. This takes five seconds or longer. Until then, only mute works.",dacMode:"These buttons cannot be used while the line out mode is DAC.",unknownFunction:"A button cannot be used while its function is unknown."},choices:"Choices on the device",choicesHint:"Only the marked choices are offered on this card, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},close:"Close",peqEditor:{open:"Edit filters",channel:"Channel",both:"Left and right",differ:"The left and the right channel differ, so you can change only one of them at a time.",filters:"Filters",preamp:"Preamp",filterName:"Filter {number}",type:"Type",types:{peaking:"Peaking",low_pass:"Low-pass",high_pass:"High-pass",low_shelf:"Low shelf",high_shelf:"High shelf"},frequency:"Frequency",gain:"Gain",boost:"Possible boost: {boost}. Permitted: {maximum}.",refused:"This change is not sent, because its possible boost would be above the permitted {maximum}, or is not known.",invalid:"Enter a number from {lowest} to {highest}.",unknown:"The filters of the active PEQ slot are not known.",outdated:"To change the filters, update TOPPING BLE. If you have already done that, restart Home Assistant.",dacMode:"The PEQ cannot be changed while the line out mode is DAC.",failed:"The change was not confirmed. The card shows the values that the device reported last."},inputLevel:{title:"Input level",hint:"The signal before PEQ, mute and volume.",waiting:"Waiting for the device",freshConnection:"The input level needs the persistent connection. You can choose it in the options of TOPPING BLE.",noData:"The device is not sending an input level at the moment."},form:{device_id:"Device",name:"Name",level:"Show the input level"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:"Control is not supported with the present settings of the device: {detail}"};var cn="TOPPING DX5 II",a=mt(pt,void 0),on=new URL(import.meta.url),Zn=3e4,an="en",ht=1/0,dn=0,ft=new Set;function un(i){return ft.add(i),()=>ft.delete(i)}function le(i){let e=i&&/^[a-z]+(-[a-z0-9]+)*$/i.test(i)?i:"en";e===an&&Date.now()<ht||(an=e,ht=1/0,ei(e))}async function ei(i){let e=++dn,t,n=!1;if(i!=="en")try{let s=await fetch(new URL(`translations/${i}.json${on.search}`,on));s.ok?t=await s.json():n=s.status!==404}catch{n=!0}if(e===dn){ht=n?Date.now()+Zn:1/0,Object.assign(a,mt(pt,t));for(let s of ft)s()}}function mt(i,e){return Object.fromEntries(Object.entries(i).map(([t,n])=>{let s=ti(e)&&Object.hasOwn(e,t)?e[t]:void 0;return typeof n!="string"?[t,mt(n,s)]:[t,ni(s,n)?s:n]}))}function ti(i){return typeof i=="object"&&i!==null}function ni(i,e){return typeof i=="string"&&i.trim()!==""&&ln(i)===ln(e)}function ln(i){return[...new Set(i.match(/\{\w+\}/g))].sort().join()}function w(i,e){return i.replace(/\{(\w+)\}/g,(t,n)=>Object.hasOwn(e,n)?e[n]:t)}function ii({language:i,number_format:e}){switch(e){case"comma_decimal":return["en-US","en"];case"decimal_comma":return["de","es","it"];case"space_comma":return["fr","sv","cs"];case"quote_decimal":return["de-CH"];case"none":return"en-US";case"system":return;default:return i}}function pn(i,e){let t=i?.number_format==="none"?{...e,useGrouping:!1}:e;try{return new Intl.NumberFormat(i&&ii(i),t)}catch{return new Intl.NumberFormat("en-GB",t)}}function E(i,e,t,n,s={}){let r=pn(n,{...s,minimumFractionDigits:e,maximumFractionDigits:t}),o=i<=0&&r.format(-i)===r.format(0);return r.format(o?0:i).replace("-","−")}function hn(i,e){let t=pn(e,{useGrouping:!0}),n=Array.from({length:10},(f,g)=>t.format(g)),s=t.formatToParts(1234567).find(({type:f})=>f==="group")?.value,r=[...i.trim()].map(f=>n.includes(f)?String(n.indexOf(f)):f).join("").replace(/[\u061c\u200e\u200f]/g,"").replace(/^[−–]/,"-").replace("٫","."),o=f=>f.replace(/[\s\u00a0\u202f]/g," ").replace("’","'"),d=s?o(r).split(o(s)):[],[l="",...p]=d,h=p.at(-1)??"";return/^[-+]?[1-9]\d{0,2}$/.test(l)&&p.slice(0,-1).every(f=>/^\d{3}$/.test(f))&&/^\d{3}([.,]\d+)?$/.test(h)&&(r=d.join("")),/^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(r)?Number(r.replace(",","."))+0:void 0}function F(i,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(i)?0:1;return`${E(i,n,n,t)} dB`}var si={off:["off","Off"],cPresets:["c_presets","C presets"],sPresets:["s_presets","S presets"],c1:["c1","C1: Small Room"],c2:["c2","C2: Studio"],s1:["s1","S1: Improved"],s2:["s2","S2: bs2b-Default"],s3:["s3","S3: bs2b-ChuMoy"],s4:["s4","S4: bs2b-JanMeier"],low:["low","Low"],high:["high","High"],dac:["dac","DAC"]};function y(i,e){return i!==void 0&&si[e].includes(i)}function W(i,e){return i?.find(t=>y(t,e))}function Re(i){return i.split(":",1)[0].replace(/^[a-z]_?\d+$/,e=>e.toUpperCase().replace("_","-"))}var Pe=["EQ1","EQ2","EQ3","EQ4","EQ5","EQ6","EQ7"],ri={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"};function fn(i,e){return i==="input"?ri[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}function Le(i){return typeof i=="number"&&Number.isFinite(i)?i:void 0}function Y(i){return i!==void 0&&/^-?\d+(\.\d+)?$/.test(i)?Number(i)+0:void 0}function gt(i){let e=Le(i?.attributes.step);return e!==void 0&&e>0?e:void 0}function mn(i,e,t){let n=Math.floor((i-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function Oe(i){let e=Y(i?.state),t=Le(i?.attributes.min),n=Le(i?.attributes.max),s=gt(i);if(e===void 0||t===void 0||n===void 0||s===void 0)return;let r=Le(i?.attributes.effective_maximum_db),o=mn(Math.min(n,r??e),t,s);return o<t?void 0:{min:t,step:s,ceiling:o,level:e,limited:r!==void 0}}function ce(i,e){let t=mn(e,i.min,i.step);return Math.max(i.min,Math.min(t,i.ceiling))}function X(i,e,t){let n=ce(i,e+t*i.step);return(n-e)*t>0?n:void 0}var gn=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function Me(i){let e=b(i("controlState")),t=e?.state;if(e&&t!=="available"){let s=e.attributes.detail;return t==="unsupported_setting"&&typeof s=="string"&&s?w(a.unsupportedSetting,{detail:s}):Object.hasOwn(a.controlState,t??"")?a.controlState[t??""]:a.notice.unknownState}if(!e&&!gn.some(s=>b(i(s))))return a.notice.unreachable;let n=Oe(b(i("volumeControl")));if(i("volumeControl")&&!n){if(y(i("outputMode")?.state,"dac"))return a.notice.fixedVolume;if((b(i("muteControl"))??i("mute"))?.state==="on")return a.notice.muted}return gn.some(s=>i(s)&&!b(i(s)))?(b(i("powerControl"))??i("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:i("volumeControl")&&!n?a.notice.unavailable:n&&!n.limited?a.notice.noLimit:void 0}var oi=100,He=class extends M{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=qe;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_gesture;_held;_ignoreSlider=!1;_releaseTimer;_stopTexts;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){le(e.locale?.language);let t=rn(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e&&le(e.locale?.language),e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let s=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&t?.locale?.number_format===e?.locale?.number_format&&t?.formatEntityState===e?.formatEntityState&&(!s||t?.devices[s]===e?.devices[s])&&Object.values(this._ids).every((r,o)=>this._seen[o]===e?.states[r]))return;this._seen=Object.values(this._ids).map(r=>e?.states[r]),this._checkVolume(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._stopTexts=un(()=>this.requestUpdate()),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._stopTexts?.(),this._forgetVolume(),this._forgetPress()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?sn(this._hass.entities,e,this.roles):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(nn(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}_format(e,t){let n=this._ids[e],s=n===void 0?void 0:this._hass?.states[n];return s&&this._hass?.formatEntityState(s,t)||t}async _call(e,t,n={}){let s=this._ids[e];if(s===void 0||!this._hass)return!1;let r=s.split(".",1)[0];try{return await this._hass.callService(r,t,n,{entity_id:s}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e),s=n?.state,r=t!==s||t!==(this._requested[e]??s);if(!ue(n)?.includes(t)||!r){this.requestUpdate();return}let o=this._requested;o[e]=t,await this._call(e,"select_option",{option:t}),o[e]===t&&delete o[e]}_selectValue(e,t){let n=W(ue(this._entity(e)),t);n!==void 0&&this._selectOption(e,n)}_volume(){return Oe(b(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._gesture,n=(this._entity("outputControl")??this._entity("output"))?.state,s=n!==this._output;this._output=n,t&&(!e||s||!ai(t,e.level)||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let r=this._request;if(r&&e?.level!==r.level){let o=e?r.targets.indexOf(e.level):-1;e&&o>=0?(r.level=e.level,r.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){(this._drag||this._gesture)&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),this._forgetDrag(),this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0,this._gesture=void 0}_forgetPress(){this._held=void 0,window.removeEventListener("pointerup",this._liftPointer)}_takeHold(){let e=this._volume();this._ignoreSlider=!1,this._gesture=e&&{level:e.level,range:e,own:[...this._request?.targets??[]]}}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let s=++n.calls;this._gesture?.own.push(t),this.requestUpdate();let r=await this._call("volumeControl","set_value",{value:t});if(!r){let o=this._gesture?.own??[],d=o.indexOf(t);d>=0&&o.splice(d,1)}this._request===n&&(!r||s===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&X(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_pressPointer(e){e.button>0||(clearTimeout(this._releaseTimer),this._held={pointer:e.pointerId},this._drag=void 0,this._takeHold(),window.addEventListener("pointerup",this._liftPointer))}_pressKey(e){this._held&&("pointer"in this._held||e.repeat)||/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)||(clearTimeout(this._releaseTimer),this._held={key:e.key},this._takeHold(),this._ignoreSlider=e.repeat)}_liftPointer=e=>{if(this._held&&"pointer"in this._held&&this._held.pointer===e.pointerId){let{changed:t}=this._held;this._forgetPress(),t&&this._releaseVolume(),this._endGesture()}};_liftKey(e){this._held&&"key"in this._held&&this._held.key===e.key&&(this._held=void 0,this._endGesture())}_leaveSlider(){this._held&&"pointer"in this._held?this._cancelDrag():(this._held=void 0,this._endGesture())}_losePointer(){this._forgetPress(),this._cancelDrag()}_endGesture(){clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>this._forgetDrag(),oi)}_dragVolume(e){let t=e.target,n=this._volume(),s=Y(t.value);if(this._ignoreSlider||!n||s===void 0){this.requestUpdate();return}this._gesture||this._takeHold(),this._drag=this._drag?{...this._drag,value:s}:{value:s,top:Number(t.max),range:n}}_changeSlider(){this._held&&"pointer"in this._held?this._held.changed=!0:this._releaseVolume()}_releaseVolume(){let e=this._drag;this._drag=void 0,this._held||(this._gesture=void 0,this._ignoreSlider=!1),this.requestUpdate();let t=this._volume();if(!e||!t||e.value===e.start)return;let n=this._request?.target??t.level,s=ce(t,e.value);e.value!==n&&s!==n&&this._setVolume(t,s)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:Y(this._entity("volume")?.state),s=n===void 0?a.unknown:F(n,gt(e),this._hass?.locale),r=pe(this._entity("muteControl")),o=(r??this._entity("mute"))?.state,d=o==="on",l=t!==void 0&&(this._request!==void 0||x(e));return{range:t,shown:n,level:s,mute:r,muteState:o,muted:d,pending:l}}render(){let e=this._hass,t=this._config;if(!e||!t)return u;let n=t.device_id?e.devices[t.device_id]:void 0,s=t.name||n?.name_by_user||n?.name||cn;if(Object.keys(this._ids).length===0)return c`<ha-card>
                <div class="content">
                    <h2 class="name">${s}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let r=this._isLive()?Me(o=>this._entity(o)):a.notice.disconnected;return c`<ha-card>
            <div class=${this.contentClass()} @keydown=${di}>
                ${this.renderContent(s)}
                <div class="notice" role="status" aria-live="polite">
                    ${r?c`<p>${r}</p>`:u}
                </div>
            </div>
        </ha-card>`}_renderRange(e,t,n,s){return c`<input
            type="range"
            aria-label=${a.volume}
            aria-valuetext=${n}
            aria-busy=${s?"true":"false"}
            min=${e.min}
            max=${this._drag?.top??Math.max(e.ceiling,t)}
            step=${e.step}
            .value=${H(String(t))}
            @pointerdown=${this._pressPointer}
            @keydown=${this._pressKey}
            @keyup=${this._liftKey}
            @blur=${this._leaveSlider}
            @input=${this._dragVolume}
            @change=${this._changeSlider}
            @pointercancel=${this._losePointer}
            @touchcancel=${this._losePointer}
        />`}};function ai(i,e){if(e===i.level)return!0;let t=i.own.indexOf(e);return t<0?!1:(i.level=e,i.own.splice(0,t+1),!0)}function pe(i){return i?.state==="on"||i?.state==="off"?i:void 0}function ue(i){let e=b(i)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===i?.state)?e:void 0}function di(i){i.repeat&&i.target.localName==="button"&&i.preventDefault()}function _n(i){let e=i.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(i.key)||i.key.length===1&&i.key!==" "&&!i.ctrlKey&&!i.metaKey)||li(e))){i.preventDefault();try{e.showPicker()}catch{}}}function li(i){try{return i.matches(":open")}catch{return!1}}var j=[{name:"C1",value:"c1",kind:"cPresets",role:"crossfeedCControl"},{name:"C2",value:"c2",kind:"cPresets",role:"crossfeedCControl"},{name:"S1",value:"s1",kind:"sPresets",role:"crossfeedSControl"},{name:"S2",value:"s2",kind:"sPresets",role:"crossfeedSControl"},{name:"S3",value:"s3",kind:"sPresets",role:"crossfeedSControl"},{name:"S4",value:"s4",kind:"sPresets",role:"crossfeedSControl"}];var ci=["Peaking","Low-pass","High-pass","Low shelf","High shelf"];function he(i){if(typeof i!="object"||i===null)return;let{gain_enabled:e,gain_db:t,filters:n}=i;if(typeof e!="boolean"||!Array.isArray(n)||e&&!S(t))return;let s={gain:e?t:0,filters:[]};for(let r of n){if(r?.enabled===!1)continue;let{enabled:o,type:d,gain_db:l,frequency_hz:p,q:h}=r??{};if(o!==!0||!ui(d)||!S(l)||!S(p)||!S(h)||p<=0||h<=0)return;s.filters.push({type:d,gain:l,frequency:p,q:h})}return s}function ui(i){return ci.includes(i)}function S(i){return typeof i=="number"&&Number.isFinite(i)}function _t(i,e){return i.filters.reduce((t,n)=>t+pi(n,e),i.gain)}function pi({type:i,gain:e,frequency:t,q:n},s){let r=s/t,o=r*r;if(i==="Low-pass"||i==="High-pass")return 20*Math.log10((i==="Low-pass"?1:o)/Math.hypot(1-o,r/n));let d=10**(e/40),l,p;if(i==="Peaking")l=[1-o,r*d/n],p=[1-o,r/(d*n)];else{let f=Math.sqrt(d)/n*r,g=[d-o,f],v=[1-d*o,f];[l,p]=i==="Low shelf"?[g,v]:[v,g]}let h=Math.hypot(...l)/Math.hypot(...p);return 20*Math.log10(h*(i==="Peaking"?1:d))}function vn(i,e){return Array.from({length:e},(t,n)=>_t(i,20*(2e4/20)**(n/(e-1))))}function bn(i,e){return JSON.stringify(i)===JSON.stringify(e)}var N=240,A=84,hi=6,yn=121,fi=24,mi=[[20,20,""],[100,100,""],[1e3,1,"k"],[1e4,10,"k"]],gi=[[20,20,""],[50,50,""],[100,100,""],[200,200,""],[500,500,""],[1e3,1,"k"],[2e3,2,"k"],[5e3,5,"k"],[1e4,10,"k"],[2e4,20,"k"]];function J(i){return Math.min(1,Math.max(0,Math.log10(i/20)/3))}function Fe({channels:i,off:e,locale:t,marks:n}){let s=i.map(m=>vn(m,yn)),r=s.flat(),o=Math.max(...r),d=Math.min(...r),l=n?6:3,p=Math.max(6,Math.ceil(Math.max(o,Math.min(-d,fi))/l)*l),h=m=>Math.min(A,Math.max(0,A/2-m/p*(A/2-hi))),f=m=>F(m,void 0,t),g=m=>E(m,0,0,t),v=m=>`${m>0?"+":""}${g(m)}`,k=m=>m.map((U,O)=>`${O?"L":"M"}${(O/(yn-1)*N).toFixed(1)} ${h(U).toFixed(1)}`).join(""),_=k(s[0]),K=n?gi:mi,et=n?[p/2,0,-p/2]:[0],ne=n?.find(m=>m.chosen);return c`<figure class="curve ${n?"large":""} ${e?"dimmed":""}">
        <div class="plot">
            <svg
                viewBox="0 0 ${N} ${A}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${e?`${a.curve}: ${a.off}`:w(a.curveOf,{highest:f(o),lowest:f(d)})}
            >
                ${K.slice(1).map(([m])=>T`<line class="grid" x1=${J(m)*N} x2=${J(m)*N} y1="0" y2=${A}></line>`)}
                ${et.map(m=>T`<line class="grid" x1="0" x2=${N} y1=${h(m)} y2=${h(m)}></line>`)}
                ${ne?T`<line class="chosen" x1=${J(ne.frequency)*N} x2=${J(ne.frequency)*N} y1="0" y2=${A}></line>`:u}
                <path class="area" d="${_}L${N} ${A/2}L0 ${A/2}Z"></path>
                ${s[1]?T`<path class="line second" d=${k(s[1])}></path>`:u}
                <path class="line" d=${_}></path>
            </svg>
            ${n?[p,p/2,0,-p/2,-p].map((m,U,{length:O})=>c`<span class="scale at" style="--y: ${h(m)/A}" aria-hidden="true"
                              >${v(m)}${U===O-1?" dB":""}</span
                          >`):u}
            ${n?.map(m=>c`<span
                        class="mark ${m.chosen?"chosen":""}"
                        style="--x: ${J(m.frequency)}; --y: ${h(m.level)/A}"
                        aria-hidden="true"
                        @click=${m.choose}
                        ><span>${m.name}</span></span
                    >`)}
        </div>
        ${n?u:c`<span class="scale top" aria-hidden="true">+${g(p)}</span>
                  <span class="scale bottom" aria-hidden="true">${g(-p)} dB</span>`}
        <figcaption aria-hidden="true">
            ${K.map(([m,U,O])=>c`<span style="--at: ${J(m)}">${g(U)}${O}</span>`)}
        </figcaption>
    </figure>`}var Ue={peaking:"Peaking",low_pass:"Low-pass",high_pass:"High-pass",low_shelf:"Low shelf",high_shelf:"High shelf"};function Ie(i){return typeof i=="object"&&i!==null?i:void 0}function Ne(i){return S(i)?i:void 0}function xn(i){return typeof i=="boolean"?i:void 0}function $n(i){let e=Ie(i),t=e?.filters;if(!e||!Array.isArray(t)||t.length===0||t.length>10)return;let n=Object.keys(Ue);return[{enabled:xn(e.gain_enabled),gain:Ne(e.gain_db)},...t.map(s=>{let r=Ie(s);return{enabled:xn(r?.enabled),type:n.find(o=>Ue[o]===r?.type),frequency:Ne(r?.frequency_hz),gain:Ne(r?.gain_db),q:Ne(r?.q)}})]}function wn(i){let e=i?.slot,t=$n(i?.left),n=$n(i?.right);return Number.isInteger(e)&&t&&n&&t.length===n.length?{slot:`EQ${e}`,left:t,right:n}:void 0}function vt(i){let{min:e,max:t,step:n}=Ie(i)??{};return S(e)&&S(t)&&S(n)&&e<t&&n>0?{min:e,max:t,step:n}:void 0}function Cn(i){let e=Ie(i),t=vt(e?.gain),n=vt(e?.frequency),s=vt(e?.q),r=e?.types,o=e?.maximum_boost;if(!t||!n||!s||!Array.isArray(r)||!S(o)||n.min<=0||s.min<=0)return;let d=r.filter(l=>typeof l=="string"&&Object.hasOwn(Ue,l));return{gain:t,frequency:n,q:s,types:d,maximumBoost:o}}function yt(i){return i.type!=="low_pass"&&i.type!=="high_pass"}function _i(i,e){let t={...i,...e};return(e.type!==void 0&&e.type!==i.type&&e.gain===void 0||!yt(t))&&(t.gain=0),t}function fe(i,{slot:e,channel:t,number:n,changes:s}){if(e!==i.slot)return i;let r=o=>o.map((d,l)=>l===n?_i(d,s):d);return{slot:i.slot,left:t==="right"?i.left:r(i.left),right:t==="left"?i.right:r(i.right)}}function xt(i,e){let t=(n,s)=>n===s||n!==void 0&&s!==void 0&&Math.abs(n-s)<1e-6;return i?.enabled===e?.enabled&&i?.type===e?.type&&t(i?.frequency,e?.frequency)&&t(i?.gain,e?.gain)&&t(i?.q,e?.q)}function Be({left:i,right:e}){return i.every((t,n)=>xt(t,e[n]))}function De([i,...e]){if(i?.enabled===void 0||i.gain===void 0)return;let t=i.enabled||i.gain>0?i.gain:0;for(let{enabled:n,type:s,gain:r,q:o}of e){if(n===!1)continue;if(n===void 0||!s||r===void 0||o===void 0||o<=0)return;let d=s==="peaking"?0:Math.max(0,20*Math.log10(Math.SQRT2*o));t+=Math.max(0,r)+d}return Math.max(0,t)}function En({left:i,right:e}){let t=[De(i),De(e)];return t.includes(void 0)?void 0:Math.max(...t)}function $t(i,e,t){return["left","right"].every(n=>{let s=De(i[n]),r=De(e[n]);return r!==void 0&&(Math.round(r*10)/10<=t||s!==void 0&&r<=s+1e-9)})}function wt([i,...e]){return he({gain_enabled:i?.enabled,gain_db:i?.gain,filters:e.map(({enabled:t,type:n,gain:s,frequency:r,q:o})=>({enabled:t,type:n&&Ue[n],gain_db:s,frequency_hz:r,q:o}))})}function bt({min:i,max:e,step:t},n){let s=i+Math.round((n-i)/t)*t;return Math.round(Math.min(e,Math.max(i,s))*1e6)/1e6+0}function Ct(i){return i!=="gain"}function Et(i,{min:e,max:t},n){let s=Math.min(t,Math.max(e,n));return Ct(i)?Math.log(s/e)/Math.log(t/e):(s-e)/(t-e)}function kt(i,e,t){let{min:n,max:s}=e;return bt(e,Ct(i)?n*(s/n)**t:n+t*(s-n))}function kn(i,e,t,n){let s=bt(e,Ct(i)?t*1.01**n:t+n*e.step);return Math.abs(s-t)<e.step*.99?bt(e,t+Math.sign(n)*e.step):s}var vi=100,Ve=1e3,Tn={peaking:"PK",low_pass:"LP",high_pass:"HP",low_shelf:"LS",high_shelf:"HS"},Sn={frequency:"Hz",gain:"dB",q:""},Ge=class{_channel;_number=1;_hold;_press;_pending=[];_message;_aim;_timer;_host;constructor(e){this._host=e}reset(){this._drop(),this._aim&&(this._aim.over=!0),this._channel=void 0,this._number=1,this._pending=[],this._message=void 0}letGo(){clearTimeout(this._timer),this._hold&&(this._hold.over=!0),this._host.requestUpdate()}_losePointer(){this._forgetPress(),this.letGo()}_forgetPress(){window.removeEventListener("pointerup",this._liftPointer),this._press=void 0}_drop(){let e=this._hold;e&&(this._press?.hold===e||e.typing&&!e.invalid)?this._lose(e):this._hold=void 0,this._host.requestUpdate()}_lose(e){e.over=!0,e.value=void 0,delete e.draft,delete e.invalid}get busy(){return this._pending.length>0}get _attributes(){return xi(this._host.entity("peqBoost"))?.attributes}get _reported(){return wn(this._attributes)}get _limits(){return Cn(this._attributes?.limits)}_requested(){let e=this._reported;return e&&this._pending.reduce(fe,e)}_shown(){let e=this._requested(),t=this._hold;return e&&t&&!t.over&&t.value!==void 0?fe(e,this._edit(e,{[t.field]:t.value})):e}_edit(e,t){return{slot:e.slot,channel:this._chosenChannel(e),number:this._number,changes:t}}_chosenChannel(e){let t=this._attributes?.channels==="separate";return this._channel??=t?"left":"both",this._channel==="both"&&!Be(e)&&(this._channel="left"),this._channel}reason(){let{isLive:e,entity:t,has:n}=this._host;return e()?(n("controlState")?t("controlState")?.state==="available":t("power")?.state==="on")?y(t("outputMode")?.state,"dac")?a.peqEditor.dacMode:this._attributes&&!this._limits?a.peqEditor.outdated:this._reported?void 0:a.peqEditor.unknown:Me(t)??a.notice.unavailable:a.notice.disconnected}check(){let{_hold:e,_aim:t}=this;t&&!t.over&&!this._isCurrent(t)&&(t.over=!0),e&&!e.over&&!this._isCurrent(e)&&(this._lose(e),this._host.requestUpdate())}_isCurrent(e){let t=this._reported;return this.reason()===void 0&&!!t&&this._isExpected(e,t)}_isExpected(e,t){if(e.base.slot!==t.slot||e.limits!==JSON.stringify(this._limits))return!1;let{channel:n}=e;if(this._chosenChannel(t)!==n)return!1;let s=e.base;for(let r=0;;r++){if((n==="right"||this._isSame(s.left,t.left))&&(n==="left"||this._isSame(s.right,t.right)))return e.base=t,e.own.splice(0,r),!0;let o=e.own[r];if(!o)return!1;s=fe(s,o)}}_isSame(e,t){return xt(e[this._number],t[this._number])}_take(e,t={}){clearTimeout(this._timer);let n=this._takeNow();if(!n){this._hold=void 0;return}return this._message=void 0,this._hold={...n,field:e,typing:!1,...t},this._hold}_takeNow(){let e=this._reported;if(!(!e||this.reason()!==void 0))return{channel:this._chosenChannel(e),base:e,limits:JSON.stringify(this._limits),own:[...this._pending],over:!1}}async _send(e){let t=this._requested(),n=this._limits,s=this._host.hass(),r=this._host.entity("peqBoost")?.entity_id;if(this._message=void 0,this._host.requestUpdate(),!t||!n||!s||r===void 0||this.reason()!==void 0)return;let o=this._edit(t,e),d=fe(t,o);if(this._isSame(t.left,d.left)&&this._isSame(t.right,d.right))return;if(!$t(t,d,n.maximumBoost)){this._message=this._refusal(n);return}let l=this._pending;l.push(o),this._hold?.own.push(o),this._aim?.own.push(o);let{slot:p,channel:h,number:f}=o;try{await s.callService("topping_ble",f===0?"set_peq_preamp":"set_peq_filter",{slot:p,channel:h,...f>0&&{filter:f},...e},{entity_id:r})}catch(g){this._pending===l&&(this._message=$i(g)??a.peqEditor.failed),Tt(this._hold?.own,o),Tt(this._aim?.own,o)}finally{Tt(l,o),this._host.requestUpdate()}}_refusal(e){return w(a.peqEditor.refused,{maximum:this._db(e.maximumBoost)})}_db(e){return F(e,void 0,this._host.hass()?.locale)}_format(e,t){let n=this._limits?.[e].step??.1,s=(String(n).split(".")[1]??"").length,r=this._host.hass()?.locale;return E(t,s,Math.max(s,3),r,{useGrouping:!1})}_withUnit(e,t){let n=Sn[e];return`${this._format(e,t)}${n&&` ${n}`}`}_invalid(e){let t=this._limits?.[e];return t&&w(a.peqEditor.invalid,{lowest:this._withUnit(e,t.min),highest:this._withUnit(e,t.max)})}_pressPointer(e,t){if(t.button>0)return;this._message=void 0,this._hold?.typing&&this._confirm(this._hold.field);let n=this._hold?.invalid?this._invalid(this._hold.field):this._message,s=this._take(e);this._press={pointer:t.pointerId,hold:s,changed:!1},this._message=n,window.addEventListener("pointerup",this._liftPointer)}_liftPointer=e=>{let t=this._press;if(t?.pointer!==e.pointerId)return;this._forgetPress();let{hold:n,changed:s}=t;if(n&&n===this._hold){if(s){this._releaseSlider(n.field);return}this._timer=setTimeout(()=>this._forget(n),vi)}};_forget(e){this._hold===e&&(this._hold=void 0,this._host.requestUpdate())}_moveSlider(e,t){if(this.check(),this._press&&this._press.hold!==this._hold){this._host.requestUpdate();return}let n=this._limits?.[e],s=this._hold??this._take(e),r=this._requestedFilter()?.[e];if(this._host.requestUpdate(),!s||s.over||s.field!==e||!n||r===void 0)return;let o=Number(t.target.value);s.value=o===An(e,n,r)?r:kt(e,n,o/Ve)}_releaseSlider(e){this.check();let t=this._hold;if(!t||t.typing){this._host.requestUpdate();return}if(this._press){this._press.changed||=this._press.hold===t&&t.field===e;return}let n=t.over?void 0:t.value;clearTimeout(this._timer),this._hold=void 0,this._host.requestUpdate(),n!==void 0&&t.field===e&&this._send({[e]:n})}_pressKey(e,t){let n={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10,Home:-1/0,End:1/0}[t.key];if(n===void 0||t.ctrlKey||t.metaKey||t.altKey)return;t.preventDefault(),this.check();let s=this._hold;if(this._press||t.repeat&&(!s||s.over))return;let o=s&&!s.over&&s.key!==void 0&&s.field===e?s:this._take(e),d=this._limits?.[e],l=o?.value??this._requestedFilter()?.[e];!o||!d||l===void 0||(o.key=t.key,o.value=Number.isFinite(n)?kn(e,d,l,n):n>0?d.max:d.min,this._host.requestUpdate())}_liftKey(e,t){this._hold?.key===t.key&&!this._press&&this._releaseSlider(e)}_leaveSlider(e){let t=this._hold;t?.field===e&&!t.typing&&(this.letGo(),t.key!==void 0&&(this._hold=void 0))}_type(e,t){this.check();let n=this._hold,s=n?.typing&&n.field===e?n:this._take(e,{typing:!0});s&&!s.over&&(s.draft=t.target.value,delete s.invalid,this._message=void 0),this._host.requestUpdate()}_pressInNumber(e,t){t.key==="Enter"&&!t.isComposing&&t.keyCode!==229?this._confirm(e):t.key==="Escape"&&(this._hold=void 0,this._host.requestUpdate())}_leaveNumber(e,t){let n=this._hold;n?.typing&&n.field===e&&document.hasFocus()&&!document.hidden&&queueMicrotask(()=>{let s=t.isConnected&&t.closest("dialog")?.open!==!1;n.over?this._forget(n):this._hold===n&&s&&this._confirm(e)})}_confirm(e){this.check();let t=this._hold,n=this._limits?.[e];if(!t||t.over||t.draft===void 0||t.field!==e||!n){this._forget(t);return}let s=hn(t.draft,this._host.hass()?.locale),r=n.step>=1&&Math.abs(s??0)<1e3&&/[.,]\d{3}$/.test(t.draft.trim());if(s===void 0||s<n.min||s>n.max||r){t.invalid=!0,this._host.requestUpdate();return}this._hold=void 0,this._send({[e]:yi(e,n,s)})}_chooseFilter(e){e!==this._number&&(this._drop(),this._aim=void 0,this._message=void 0,this._number=e)}_chooseChannel(e){this._drop(),this._aim=void 0,this._message=void 0,this._channel=e}_takeAim=e=>{let t=e.currentTarget,n=e.type==="keydown"&&!!this._aim&&t.querySelector("select")!==null;(bi(t)??n)||(this._aim=this._takeNow())};_sendChoice(e){this.check();let t=this._aim;this._aim=void 0,t?.over?this._host.requestUpdate():this._send(e)}_filterOf(e){return e&&e[this._chosenChannel(e)==="right"?"right":"left"][this._number]}_requestedFilter(){return this._filterOf(this._requested())}_isPending(e,t){return this._pending.some(({slot:n,channel:s,number:r,changes:o})=>n===t.slot&&r===this._number&&(s==="both"||this._channel==="both"||s===this._channel)&&(e in o||e==="gain"&&"type"in o))}render(e=!0){this.check();let t=this._shown(),n=this._limits,s=this.reason();return c`<div class="editor">
            ${t?this._renderCurve(t):u}
            ${t&&n?c`${this._renderChannels(t)} ${this._renderFilters(t)}
                  ${this._renderFilter(t,n,s===void 0)}
                  ${this._renderBoost(t,n)}`:u}
            ${this.renderStatus(s!==void 0&&(e||!this._isNotice(s))?s:void 0)}
        </div>`}_isNotice(e){return![a.peqEditor.dacMode,a.peqEditor.outdated,a.peqEditor.unknown].includes(e)}renderStatus(e){let t=e??this._message??(this.busy?a.unconfirmed:void 0);return c`<div class="editor-status" role="status" aria-live="polite">
            ${t?c`<p>${t}</p>`:u}
        </div>`}_renderCurve(e){let t=this._chosenChannel(e)==="right",[n,s]=t?[e.right,e.left]:[e.left,e.right],[r,o]=[wt(n),wt(s)];if(!r||!o)return u;let d=n.flatMap((l,p)=>p>0&&l.frequency!==void 0&&(l.enabled||p===this._number)?[{name:String(p),frequency:l.frequency,level:_t(r,l.frequency),chosen:p===this._number,choose:()=>this._chooseFilter(p)}]:[]);return Fe({channels:Be(e)?[r]:[r,o],off:this._host.entity("peqControl")?.state==="off",locale:this._host.hass()?.locale,marks:d})}_renderChannels(e){let t=this._chosenChannel(e),n=Be(e),s=[["both","L+R",a.peqEditor.both],["left","L",a.left],["right","R",a.right]];return c`<div class="group channel">
            <div class="label" aria-hidden="true">${a.peqEditor.channel}</div>
            <div
                class="segments"
                style="--columns: 3"
                role="group"
                aria-label=${a.peqEditor.channel}
            >
                ${s.map(([r,o,d])=>c`<button
                            type="button"
                            class=${r}
                            aria-label="${o}: ${d}"
                            title=${d}
                            aria-pressed=${r===t?"true":"false"}
                            ?disabled=${r==="both"&&!n}
                            @click=${()=>this._chooseChannel(r)}
                        >
                            ${o}
                        </button>`)}
            </div>
            ${n?u:c`<p class="subtitle">${a.peqEditor.differ}</p>`}
        </div>`}_nameOf(e){return e===0?a.peqEditor.preamp:w(a.peqEditor.filterName,{number:this._format("frequency",e)})}_renderFilters(e){let t=e[this._chosenChannel(e)==="right"?"right":"left"],n=this._host.hass()?.locale;return c`<div class="group">
            <div class="label" aria-hidden="true">${a.peqEditor.filters}</div>
            <div class="filters" role="group" aria-label=${a.peqEditor.filters}>
                ${t.map((s,r)=>{let{type:o,enabled:d}=s,l=[this._nameOf(r),r===0?"":o?a.peqEditor.types[o]:a.unknown,d===void 0?a.unknown:d?a.on:a.off].filter(Boolean);return c`<button
                        type="button"
                        class="${r===0?"preamp":""} ${d?"":"is-off"}"
                        aria-label=${l.join(", ")}
                        aria-pressed=${r===this._number?"true":"false"}
                        @click=${()=>this._chooseFilter(r)}
                    >
                        ${r===0?c`<span>${a.peqEditor.preamp}</span>`:c`<span>${E(r,0,0,n)}</span>
                                  <small>${o?Tn[o]:"?"}</small>`}
                    </button>`})}
            </div>
        </div>`}_renderFilter(e,t,n){let s=this._filterOf(e);if(!s)return u;let r=this._nameOf(this._number),o=this._isPending("enabled",e),d=s.enabled,l=this._number===0?["gain"]:yt(s)?["frequency","gain","q"]:["frequency","q"];return c`<div class="panel stacked filter" role="group" aria-label=${r}>
            <div class="field-head">
                <span class="filter-name">${r}</span>
                <button
                    type="button"
                    role="switch"
                    class="switch filter-switch"
                    aria-label=${r}
                    title=${o?a.unconfirmed:r}
                    aria-checked=${d?"true":"false"}
                    aria-busy=${o?"true":"false"}
                    ?disabled=${!n||d===void 0}
                    @pointerdown=${this._takeAim}
                    @keydown=${this._takeAim}
                    @click=${()=>this._sendChoice({enabled:!d})}
                >
                    <span class="knob"></span>
                </button>
            </div>
            ${this._number>0?this._renderType(s,e,t,n):u}
            ${l.map(p=>this._renderValue(p,s[p],e,t,n))}
        </div>`}_renderType(e,t,n,s){let{type:r}=e,o=r&&!n.types.includes(r)?[...n.types,r]:n.types;return c`<div
            class="value"
            @focusin=${this._takeAim}
            @pointerdown=${this._takeAim}
            @keydown=${this._takeAim}
        >
            <span class="panel-label" aria-hidden="true">${a.peqEditor.type}</span>
            ${this._host.renderList("filterType",a.peqEditor.type,o.map(d=>[d,`${Tn[d]} – ${a.peqEditor.types[d]}`]),r,s,this._isPending("type",t),d=>{n.types.includes(d)&&this._sendChoice({type:d})})}
        </div>`}_renderValue(e,t,n,s,r){let o=s[e],d=this._hold?.field===e&&!this._hold.over?this._hold:void 0,l=e==="q"?"Q":a.peqEditor[e],p=Sn[e],h=this._isPending(e,n)?"true":"false",f=!r||t===void 0,g=d?.draft??(t===void 0?"":this._format(e,t)),v=t===void 0?a.unknown:this._withUnit(e,t),k=t===void 0?0:An(e,o,t);return c`<div class="value ${e}">
                <span class="panel-label" aria-hidden="true">${l}</span>
                <span class="number">
                    <input
                        type="text"
                        inputmode=${o.min<0?"text":"decimal"}
                        autocomplete="off"
                        spellcheck="false"
                        dir="ltr"
                        class="exact"
                        aria-label=${p?`${l} (${p})`:l}
                        aria-invalid=${d?.invalid?"true":"false"}
                        aria-busy=${h}
                        title=${h==="true"?a.unconfirmed:u}
                        .value=${H(g)}
                        ?disabled=${f}
                        @input=${_=>this._type(e,_)}
                        @keydown=${_=>this._pressInNumber(e,_)}
                        @blur=${_=>this._leaveNumber(e,_.target)}
                    />
                    <span class="unit" aria-hidden="true">${p}</span>
                </span>
                <input
                    type="range"
                    class="track"
                    style="--share: ${k/Ve}"
                    aria-label=${l}
                    aria-valuetext=${v}
                    aria-busy=${h}
                    min="0"
                    max=${Ve}
                    step="1"
                    .value=${H(String(k))}
                    ?disabled=${f}
                    @pointerdown=${_=>this._pressPointer(e,_)}
                    @keydown=${_=>this._pressKey(e,_)}
                    @keyup=${_=>this._liftKey(e,_)}
                    @blur=${()=>this._leaveSlider(e)}
                    @input=${_=>this._moveSlider(e,_)}
                    @change=${()=>this._releaseSlider(e)}
                    @pointercancel=${this._losePointer.bind(this)}
                    @touchcancel=${this._losePointer.bind(this)}
                />
            </div>
            ${d?.invalid?c`<p class="subtitle invalid" role="alert">
                      ${this._invalid(e)}
                  </p>`:u}`}_renderBoost(e,t){let n=En(e),s=this._requested(),r=this._hold?.value!==void 0&&!this._hold.over&&s!==void 0&&!$t(s,e,t.maximumBoost);return c`<div class="boost ${r?"refused":""}">
            <p class="subtitle">
                ${w(a.peqEditor.boost,{boost:n===void 0?a.unknown:this._db(n),maximum:this._db(t.maximumBoost)})}
            </p>
            <div aria-live="polite">
                ${r?c`<p class="refusal">${this._refusal(t)}</p>`:u}
            </div>
        </div>`}};function bi(i){try{return i.querySelector("select:open")!==null}catch{return}}function An(i,e,t){return Math.round(Et(i,e,t)*Ve)}function yi(i,e,t){return kt(i,e,Et(i,e,t))}function Tt(i,e){let t=i?.indexOf(e)??-1;t>=0&&i?.splice(t,1)}function xi(i){return i?.state==="unknown"?i:b(i)}function $i(i){let e=typeof i=="object"&&i!==null?i.message:void 0;return typeof e=="string"&&e.trim()?e:void 0}var qn=nt`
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
    [aria-busy="true"]:is(button, select, .level, .bar, .exact) {
        animation: unconfirmed 1.2s ease-in-out infinite alternate;
    }

    @keyframes unconfirmed {
        to {
            opacity: 0.55;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        [aria-busy="true"]:is(button, select, .level, .bar, .exact) {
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
        /* Not like the rows of buttons with the same name. */
        display: inline;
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

    .plot {
        position: relative;
    }

    .curve.large svg {
        height: 190px;
        overflow: hidden;
    }

    .curve .scale.at {
        inset-inline-start: 0;
        inset-block-start: calc(100% * var(--y));
        translate: 0 -50%;
        pointer-events: none;
    }

    .curve line.chosen {
        stroke: var(--accent);
        stroke-dasharray: 2 3;
        vector-effect: non-scaling-stroke;
    }

    /* The finger needs more room than the point that it touches. */
    .mark {
        position: absolute;
        inset-inline-start: calc(100% * var(--x));
        inset-block-start: calc(100% * var(--y));
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        translate: -50% -50%;
        cursor: pointer;
    }

    .mark span {
        display: grid;
        place-items: center;
        width: 16px;
        height: 16px;
        border: 1px solid var(--accent);
        border-radius: 50%;
        background: var(--card-background-color, #fff);
        color: var(--text);
        font-size: 10px;
        line-height: 1;
    }

    .mark.chosen {
        z-index: 1;
    }

    .mark.chosen span {
        width: 20px;
        height: 20px;
        background: var(--accent);
        color: var(--on-accent);
    }

    /* The editor of the PEQ filters */

    .editor {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .editor p {
        margin: 0;
    }

    /* It stays on the page for screen readers, but takes no room without a text. */
    .editor-status:not(:has(p)) {
        margin-top: -14px;
    }

    .open-editor + .editor-status:not(:has(p)) {
        margin-top: 0;
    }

    .editor-status p {
        overflow-wrap: anywhere;
        margin: 0;
        padding: 8px 12px;
        border-inline-start: 4px solid var(--accent);
        font-size: 13px;
        line-height: 18px;
    }

    .channel .subtitle {
        margin-top: 6px;
    }

    .filters {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 6px;
    }

    .filters button {
        gap: 4px;
        height: 34px;
        padding: 0 4px;
        border-radius: 10px;
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
    }

    .filters .preamp {
        grid-column: 1 / -1;
    }

    .filters small {
        font-size: 11px;
        font-weight: 400;
    }

    .filters .is-off {
        color: var(--text-secondary);
        text-decoration: line-through;
    }

    .filters button[aria-pressed="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    .panel.filter {
        gap: 12px;
    }

    .filter-name {
        font-weight: 500;
    }

    .value {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 4px 12px;
    }

    .value > select {
        width: auto;
        max-width: 100%;
    }

    .number {
        display: flex;
        align-items: center;
        gap: 6px;
        /* The unit is behind the number in every language, as on the device. */
        direction: ltr;
    }

    .exact {
        width: 84px;
        height: 34px;
        padding: 0 8px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--surface);
        color: var(--text);
        font: inherit;
        font-variant-numeric: tabular-nums;
        text-align: end;
        cursor: text;
    }

    .exact[aria-invalid="true"] {
        border-color: var(--error-color, #db4437);
    }

    .unit {
        width: 18px;
        color: var(--text-secondary);
        font-size: 12px;
    }

    .invalid {
        color: var(--error-color, #db4437);
    }

    .track {
        --grip: 20px;
        grid-column: 1 / -1;
        width: 100%;
        height: 28px;
        border-radius: 14px;
        /* Values rise from left to right in every language, like the curve. */
        direction: ltr;
    }

    .track::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(var(--accent), var(--accent)) no-repeat
            color-mix(in srgb, var(--text) 18%, transparent);
        background-size: calc(var(--grip) / 2 + (100% - var(--grip)) * var(--share)) 100%;
    }

    .track::-moz-range-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(var(--accent), var(--accent)) no-repeat
            color-mix(in srgb, var(--text) 18%, transparent);
        background-size: calc(var(--grip) / 2 + (100% - var(--grip)) * var(--share)) 100%;
    }

    .track::-webkit-slider-thumb {
        appearance: none;
        box-sizing: border-box;
        width: var(--grip);
        height: var(--grip);
        margin-top: -7px;
        border: 3px solid var(--accent);
        border-radius: 50%;
        background: var(--card-background-color, #fff);
    }

    .track::-moz-range-thumb {
        box-sizing: border-box;
        width: var(--grip);
        height: var(--grip);
        border: 3px solid var(--accent);
        border-radius: 50%;
        background: var(--card-background-color, #fff);
    }

    input:disabled {
        opacity: 0.5;
        cursor: default;
    }

    .boost.refused .subtitle {
        color: var(--text);
        font-weight: 500;
    }

    .refusal {
        padding: 6px 12px;
        border-inline-start: 4px solid var(--warning);
        font-size: 13px;
        line-height: 18px;
    }

    .open-editor {
        width: 100%;
        min-height: 32px;
        font-weight: 500;
    }

    .panels + .edit-peq,
    .edit-peq + .panels {
        margin-top: 8px;
    }

    dialog {
        box-sizing: border-box;
        width: min(560px, calc(100vw - 16px));
        max-width: none;
        max-height: calc(100dvh - 32px);
        padding: 0;
        overflow: auto;
        border: none;
        border-radius: var(--ha-card-border-radius, 12px);
        background: var(--ha-card-background, var(--card-background-color, #fff));
        color: var(--text);
    }

    dialog::backdrop {
        background: rgb(0 0 0 / 50%);
    }

    /* The input level */

    .input-level .subtitle,
    .meter-state {
        margin: 0 0 8px;
    }

    .meters {
        /* Frequencies rise from left to right in every language. */
        direction: ltr;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .idle .meters {
        opacity: 0.45;
    }

    .meter-row {
        display: grid;
        grid-template-columns: 14px minmax(0, 1fr) 68px;
        align-items: center;
        gap: 8px;
        color: var(--text-secondary);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
        line-height: 16px;
    }

    .meter-value {
        text-align: end;
        white-space: nowrap;
    }

    .meter {
        --level: 0;
        overflow: hidden;
        border-radius: 3px;
        background: var(--surface);
    }

    .meter > div {
        height: 8px;
        background: var(--accent);
        transform: scaleX(var(--level));
        transform-origin: left;
    }

    .bands {
        display: flex;
        gap: 2px;
        height: 64px;
    }

    .bands .meter {
        flex: 1;
        border-radius: 2px;
    }

    .bands .meter > div {
        height: 100%;
        transform: scaleY(var(--level));
        transform-origin: bottom;
    }

    .band-names {
        position: relative;
        height: 14px;
        color: var(--text-secondary);
        font-size: 10px;
        line-height: 14px;
    }

    .band-names span {
        position: absolute;
        left: calc(100% * var(--at));
        translate: calc(-100% * var(--at));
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
`;var L=[...qe,"samplingRate","enabledInputs","enabledOutputs"],Rn=[{role:"buttonAControl",name:"A",functionRole:"buttonAFunction"},{role:"buttonBControl",name:"B",functionRole:"buttonBFunction"},{role:"sceneC1Control",name:"C1"},{role:"sceneC2Control",name:"C2"}],ze=Rn.flatMap(i=>"functionRole"in i?[i.role,i.functionRole]:[i.role]),$=class extends He{static styles=qn;roles=L;_crossfeedKind="cPresets";_wantedCrossfeed;_running;setConfig(e){let t=this._config?.device_id;super.setConfig(e),e.device_id!==t&&(this._running=void 0)}_has(e){return this._ids[e]!==void 0}get _power(){return(pe(this._entity("powerControl"))??b(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return b(this._entity(e))?.state}_enabled(e){return P(this._entity(e),"enabled")}_offered(e,t,n){let s=this._enabled(t);return s?e.filter(r=>s.includes(Re(r))||r===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=Y(this._value("samplingRate")),n=this._value("input")===void 0?"inputControl":"input",s=this._value(n);return[s===void 0?void 0:this._format(n,s),t===void 0?void 0:`${E(t,0,2,this.hass?.locale)} kHz`].filter(Boolean).join(" · ")||a.on}_renderHeader(e){return c`<div class="header">
            <div class="badge" aria-hidden="true"><ha-icon icon="mdi:audio-video"></ha-icon></div>
            <div class="titles">
                <h2 class="name">${e}</h2>
                <div class="status"><span class="dot" aria-hidden="true"></span>${this._stream()}</div>
            </div>
            ${this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}
        </div>`}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high",n=e==="on"||e==="off"?a.mute:a.muteUnknown;return this._renderRoundButton("muteControl",e,n,t)}_renderRoundButton(e,t,n,s){if(!this._has(e))return u;let r=pe(this._entity(e));return c`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${x(r)?a.unconfirmed:n}
            aria-pressed=${t==="on"?"true":t==="off"?"false":u}
            aria-busy=${x(r)?"true":"false"}
            ?disabled=${!r}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${s} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{pending:e,mute:t}=this._volumeView(),n=e||x(t);return c`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${n?"true":"false"}
            title=${n?a.unconfirmed:u}
            >${this._levelText()}</span
        >`}_levelText(){let{level:e,muted:t}=this._volumeView();return t?c`${a.muted} <span class="muted-level">${e}</span>`:this._muteUnknown?c`${e} <span class="muted-level">${a.muteUnknown}</span>`:e}get _muteUnknown(){let{muteState:e}=this._volumeView();return this._power==="on"&&e!==void 0&&!/^(on|off)$/.test(e)}_renderBar(){let{range:e,shown:t,level:n,pending:s}=this._volumeView();return c`<div
            class="bar ${e?"":"fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${s?"true":"false"}
        >
            ${this._renderLevel()}
            ${e&&t!==void 0?c`<div class="fill" aria-hidden="true"><span>${this._levelText()}</span></div>
                      ${this._renderRange(e,t,n,s)}`:u}
        </div>`}_renderSteps(){return c`<div class="steps">
            ${this._renderStep(-1)} ${this._renderMuteButton()} ${this._renderStep(1)}
        </div>`}_renderStep(e){if(!this._has("volumeControl"))return u;let{range:t,shown:n}=this._volumeView(),s=e>0?"plus":"minus",r=e>0?a.volumeUp:a.volumeDown,o=t&&n!==void 0&&X(t,n,e)!==void 0;return c`<button
            type="button"
            class="round ${s}"
            aria-label=${r}
            title=${r}
            ?disabled=${!t}
            aria-disabled=${o?"false":"true"}
            @click=${()=>this._stepVolume(e)}
        >
            <ha-icon icon="mdi:${s}" aria-hidden="true"></ha-icon>
        </button>`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_route(e){let t=`${e}Control`,n=this._entity(t),s=ue(n),r=s?n?.state:this._value(e)??n?.state,o=r!==void 0&&!["unavailable","unknown"].includes(r),d=s??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??[],l=o&&!d.includes(r)?[...d,r]:d;return{role:t,control:n,shown:l,active:r,usable:s!==void 0}}_routes(e){let{role:t,control:n,shown:s,active:r,usable:o}=this._route(e);return s.map(d=>({label:this._format(t,d),icon:fn(e,d),active:d===r,pending:d===r&&x(n),usable:o,choose:()=>{this._selectOption(t,d)}}))}_renderRouteList(e,t){let{role:n,control:s,shown:r,active:o,usable:d}=this._route(e);return this._renderList(e,t,r.map(l=>[l,this._format(n,l)]),o,d,x(s),l=>{this._selectOption(n,l)})}_renderRows(){let e=(t,n)=>c`<div class="line ${t}">
                <span class="label" aria-hidden="true">${n}</span>
                ${this._renderChoices("pills",n,this._routes(t))}
            </div>`;return c`<div class="lines">
            ${e("input",a.input)} ${e("output",a.output)}
        </div>`}_optionChoices(e){let t=this._entity(e);return(ue(t)??[]).map(n=>({label:this._format(e,n),active:n===t?.state,pending:n===t?.state&&x(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,s=""){let r=n.length>4?Math.ceil(n.length/2):n.length||1;return c`<div
            class="${e} ${s} ${r>3?"tight":""}"
            style="--columns: ${r}"
            role="group"
            aria-label=${t}
        >
            ${n.length===0?c`<span class="empty">${a.unavailable}</span>`:n.map(o=>c`<button
                              type="button"
                              aria-pressed=${o.active?"true":"false"}
                              aria-busy=${o.pending?"true":"false"}
                              title=${o.title??(o.pending?a.unconfirmed:u)}
                              ?disabled=${!o.usable}
                              @click=${o.choose}
                          >
                              ${o.icon?c`<ha-icon icon=${o.icon} aria-hidden="true"></ha-icon>`:u}
                              <span>${o.label}</span>
                              ${e==="tiles"&&o.active?c`<ha-icon
                                        class="check"
                                        icon="mdi:check"
                                        aria-hidden="true"
                                    ></ha-icon>`:u}
                          </button>`)}
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let r=(o,d)=>({label:d,active:!1,pending:x(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[r("turn_off",a.off),r("turn_on",a.on)],`small ${e}`)}let s=pe(n);return qt(e,t,s?.state==="on",s,()=>this._toggle(e))}_renderList(e,t,n,s,r,o,d){let l=n.some(([p])=>p===s);return c`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:u}
            ?disabled=${!r}
            @keydown=${_n}
            @change=${p=>{d(p.currentTarget.value),this.requestUpdate()}}
        >
            ${l?u:c`<option value="" disabled .selected=${H(!0)}>
                      ${r?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([p,h])=>c`<option value=${p} .selected=${H(p===s)}>
                        ${h}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,s=r=>this._format(e,r)){let r=this._entity(e),o=P(r,"options"),d=r!==void 0&&r.state!=="unavailable"&&o!==void 0,l=b(r)?.state,p=d?this._offered(o,n,l):[];return this._renderList(e,t,p.map(h=>[h,s(h)]),l,d,x(r),h=>{l===void 0&&o?.includes(h)?this._call(e,"select_option",{option:h}):this._selectOption(e,h)})}_renderPeqList(e){return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",t=>this._slotName(t))}_slotName(e){let t=this._config?.peq_names?.[e]?.trim()||this._profileName(e);return t?w(a.peqName,{name:t,slot:e}):this._format("peqSlotControl",e)}_profileName(e){let t=this._entity("peqBoost")?.attributes.names,n=typeof t=="object"&&t!==null&&Object.hasOwn(t,e)?t[e]:void 0;return typeof n=="string"?n.trim():void 0}_createEditor(){return new Ge({hass:()=>this.hass,isLive:()=>this._isLive(),entity:e=>this._entity(e),has:e=>this._has(e),requestUpdate:()=>this.requestUpdate(),renderList:(...e)=>this._renderList(...e)})}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");if(y(e,"off"))return"Off";let t=j.filter(({kind:n})=>y(e,n));return this._crossfeedKind=t[0]?.kind??this._crossfeedKind,t.find(({role:n,value:s})=>y(this._value(n),s))?.name}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>x(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=this._entity("crossfeedTypeControl"),s=b(n)!==void 0,r=W(P(n,"options"),"off"),o=r===void 0?[]:[["Off",this._format("crossfeedTypeControl",r)]];for(let{name:d,role:l,value:p}of j){let h=this._presetOption(l,p);h!==void 0&&(!t||t.includes(d)||d===e)&&o.push([d,this._format(l,h)])}return this._renderList("crossfeed",a.crossfeed,s?o:[],e,s,this._crossfeedPending,d=>{this._chooseCrossfeed(d)})}_presetOption(e,t){return W(Pn(this._entity(e),"options"),t)}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=b(this._entity("crossfeedTypeControl")),s=j.find(f=>f.name===e),r=W(P(n,"options"),s?.kind??"off");if(e===t||r===void 0||!s&&e!=="Off")return;let o=this._wantedCrossfeed!==void 0,d=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let l=!0;(n?.state!==r||o)&&(l=await this._call("crossfeedTypeControl","select_option",{option:r}));let p=this._wantedCrossfeed===e&&this._ids===d&&this._isLive(),h=s&&this._presetOption(s.role,s.value);l&&s&&h!==void 0&&p&&await this._call(s.role,"select_option",{option:h}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=j.filter(({name:n})=>e?.includes(n)).map(({kind:n})=>n);return t.includes(this._crossfeedKind)?this._crossfeedKind:t[0]??this._crossfeedKind}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,this._selectValue("crossfeedTypeControl",y(e,"off")?this._kind():"off")}_renderActions(){let e=Rn.filter(({role:t})=>this._has(t));return e.length===0?u:c`<div class="group actions">
                  <div class="label" aria-hidden="true">${a.actions.title}</div>
                  <div class="keys" role="group" aria-label=${a.actions.title}>
                      ${e.map(t=>this._renderAction(t))}
                  </div>
                  <p class="subtitle" id="actions-note" aria-live="polite">
                      ${this._actionsNote(e)}
                  </p>
              </div>`}_renderAction(e){let t=this._running?.action===e;return c`<button
            type="button"
            class="key ${e.role}"
            aria-describedby="actions-note"
            aria-busy=${t?"true":"false"}
            aria-disabled=${this._running&&!t?"true":"false"}
            ?disabled=${!At(this._entity(e.role))}
            @click=${()=>{this._press(e)}}
        >
            <span class="key-name">${e.name}</span>
            <span class="key-label">${this._actionLabel(e)}</span>
        </button>`}_actionLabel(e){if(!("functionRole"in e))return a.actions.scene;let t=this._value(e.functionRole);return t===void 0?u:this._format(e.functionRole,t)}_actionsNote(e){if(this._running)return"functionRole"in this._running.action?a.actions.pressing:a.actions.recalling;if(this._value("controlState")==="available"){if(y(this._entity("outputMode")?.state,"dac"))return a.actions.dacMode;let t=e.filter(({role:n})=>!At(this._entity(n)));if(t.length>0&&t.every(n=>"functionRole"in n))return a.actions.unknownFunction}return a.actions.hint}async _press(e){if(this._running||!At(this._entity(e.role)))return;let t=this._running={action:e};this.requestUpdate(),await this._call(e.role,"press"),this._running===t&&(this._running=void 0),this.requestUpdate()}_toggleGain(){this._selectValue("gainControl",y(this._value("gainControl"),"high")?"low":"high")}};function At(i){return i!==void 0&&i.state!=="unavailable"}function qt(i,e,t,n,s,r=x(n)){return c`<button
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
    </button>`}function P(i,e){return i?.state==="unavailable"?void 0:Pn(i,e)}function Pn(i,e){let t=i?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function Z({peq_names:i}){if(i!==void 0){if(typeof i!="object"||i===null||Array.isArray(i))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(i)){if(!Pe.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function ee(i){return{schema:[...i.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:Pe.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>Pe.includes(e.name)?e.name:i.computeLabel(e)}}var je=class extends ${getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return c`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRows()}`}};var Ln=120,me=92,_e=135,ge=270,On=46,te=class extends ${_turn;disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_renderDial(){let{range:e,shown:t,level:n,muted:s,pending:r,mute:o}=this._volumeView(),d=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),l=this._share(),[p,h]=ve(_e+l*ge,me),f=r||x(o),g=T`
            ${Array.from({length:On},(k,_)=>{let K=_/(On-1),[et,ne]=ve(_e+K*ge,108),[m,U]=ve(_e+K*ge,_%5?112:116),O=e!==void 0&&K<=l;return T`<line class=${O?"tick lit":"tick"}
                    x1=${et} y1=${ne} x2=${m} y2=${U}></line>`})}
            <path class="arc" d=${Mn}></path>
            ${l>0?T`<path class="arc value" d=${Mn} pathLength="100"
                      stroke-dasharray="${l*100} 200"></path>`:u}
            ${e?T`<circle class="handle" cx=${p} cy=${h} r="11"></circle>
                      <circle class="grip" cx=${p} cy=${h} r="24"
                          @pointerdown=${this._startTurn}></circle>`:u}`,v=c`<svg viewBox="0 0 240 240" aria-hidden="true">${g}</svg>`;return c`<div class="dial ${e?"":"fixed"}" role="group" aria-label=${a.volume}>
            ${e&&t!==void 0?c`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${a.volume}
                      aria-valuemin=${e.min}
                      aria-valuemax=${d}
                      aria-valuenow=${t}
                      aria-valuetext=${n}
                      aria-busy=${r?"true":"false"}
                      @keydown=${this._turnByKey}
                      @keyup=${this._releaseTurnKey}
                      @blur=${this._leaveDial}
                  >
                      ${v}
                  </div>`:v}
            <div class="readout">
                <div
                    class="level ${s||t===void 0?"words":""}"
                    aria-live=${this._drag?"off":"polite"}
                    aria-busy=${f?"true":"false"}
                    title=${f?a.unconfirmed:u}
                >
                    ${s?a.muted:n}
                </div>
                <div class="caption">
                    ${s?c`<span class="muted-level">${n}</span>`:this._muteUnknown?c`<span class="muted-level">${a.muteUnknown}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),s=this._angleOf(e);if(this._turn||!t||n===void 0||s===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let r=Math.max(t.ceiling,n),o=r>t.min?(n-t.min)/(r-t.min):0;this._turn={pointer:e.pointerId,angle:s,position:o},this._takeHold(),this._drag={value:n,top:r,range:t,start:this._drag?.start??n},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let s=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||s===void 0)return;let r=(s-t.angle+540)%360-180;if(Math.abs(r)>90)return;t.angle=s,t.position+=r/ge;let{range:o,top:d}=n,l=Math.min(1,Math.max(0,t.position)),p=ce(o,o.min+l*(d-o.min)+o.step/2);this._drag={...n,value:p}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),s=e.clientY-(t.top+t.height/2);return Math.hypot(n,s)<t.width*.12?void 0:Math.atan2(s,n)*180/Math.PI}_turnByKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:s}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||s===void 0))return;if(!this._drag){if(e.repeat)return;this._takeHold()}let r=t>0?1:-1,o=s;for(let h=0;h<Math.abs(t);h++)o=X(n,o,r)??o;let d=this._drag?.range??n,l=this._drag?.top??Math.max(n.ceiling,s),p=this._drag?.start??s;this._drag={value:o,top:l,range:d,start:p}}_releaseTurnKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}};function ve(i,e){let t=i*Math.PI/180,n=s=>Math.round(s*100)/100;return[n(Ln+e*Math.cos(t)),n(Ln+e*Math.sin(t))]}var Mn=(()=>{let[i,e]=ve(_e,me),[t,n]=ve(_e+ge,me);return`M${i} ${e}A${me} ${me} 0 1 1 ${t} ${n}`})();var Ke=class extends te{getCardSize(){return 7}getGridOptions(){return{columns:12,min_columns:6}}renderContent(e){return c`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}`}};var wi=Object.keys(a.choiceGroups),Qe=class extends te{roles=[...L,...ze,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","brightnessControl","themeControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];_wantedChoices={};_editor=this._createEditor();_editing=!1;static getConfigForm(){return ee(super.getConfigForm())}checkConfig(e){Z(e)}getCardSize(){return 16}getGridOptions(){return{columns:12,min_columns:9}}_findEntities(){let e=this._ids.peqBoost;super._findEntities(),this._wantedChoices={},this._ids.peqBoost!==e&&(this._editor.reset(),this._dialog?.close())}disconnectedCallback(){super.disconnectedCallback(),this._closed()}get _dialog(){return this.shadowRoot?.querySelector("dialog")}async _openEditor(){this._editing=!0,this.requestUpdate(),await this.updateComplete;let e=this._dialog;e?.isConnected&&!e.open&&e.showModal()}_closed(){this._editing=!1,this._editor.letGo()}_renderEditorButton(){return c`<div class="panel stacked edit-peq">
            <button type="button" class="open-editor" @click=${this._openEditor}>
                <ha-icon icon="mdi:tune-variant" aria-hidden="true"></ha-icon>
                <span>${a.peqEditor.open}</span>
            </button>
            ${this._editing?u:this._editor.renderStatus()}
        </div>`}_renderEditor(){let e=this._value("peqSlotControl");return c`<dialog
            aria-label=${a.peqEditor.open}
            @cancel=${()=>this._editor.letGo()}
            @close=${this._closed}
        >
            ${this._editing?c`<div class="${this.contentClass()} editor-content">
                      <div class="header">
                          <div class="titles">
                              <h2 class="name">${a.peqEditor.open}</h2>
                              ${e===void 0?u:c`<div class="status">${this._slotName(e)}</div>`}
                          </div>
                          <button
                              type="button"
                              class="round close"
                              aria-label=${a.close}
                              title=${a.close}
                              @click=${()=>this._dialog?.close()}
                          >
                              <ha-icon icon="mdi:close" aria-hidden="true"></ha-icon>
                          </button>
                      </div>
                      ${this._editor.render()}
                  </div>`:u}
        </dialog>`}renderContent(e){return c`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input",a.input)} ${this._renderTiles("output",a.output)}
            ${this._renderSound()} ${this._renderActions()} ${this._renderDisplay()}
            ${this._renderAvailableChoices()}
            ${this._has("peqBoost")?this._renderEditor():u}`}_renderTiles(e,t){return c`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("tiles",t,this._routes(e))}
        </div>`}_renderSound(){let e=this._value("crossfeedTypeControl"),t=this._value("gainControl"),n=[this._has("peqControl")?c`<div class="panel peq-panel">
                      <span class="panel-label">${a.peq}</span>
                      ${this._renderSwitch("peqControl",a.peq)}
                  </div>`:u,this._has("peqSlotControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.preset}</span>
                      ${this._renderPeqList(a.preset)}
                  </div>`:u].filter(r=>r!==u),s=[this._has("gainControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${y(t,"high")?"high":""}`)}
                  </div>`:u,this._has("crossfeedTypeControl")?c`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${qt("crossfeed",a.crossfeed,e!==void 0&&!y(e,"off"),e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:u,this._has("filterControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:u].filter(r=>r!==u);return n.length+s.length===0&&!this._has("peqBoost")?u:c`<div class="group sound">
                  <div class="label">${a.sound}</div>
                  ${n.length?c`<div class="panels two">${n}</div>`:u}
                  ${this._has("peqBoost")?this._renderEditorButton():u}
                  ${s.length?c`<div class="panels three">${s}</div>`:u}
              </div>`}_renderDisplay(){if(!this._has("brightnessControl"))return u;let e=this._value("themeControl");return c`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${a.display}</div>
                ${e?c`<div class="subtitle">${w(a.theme,{name:this._format("themeControl",e)})}</div>`:u}
            </div>
            ${this._renderChoices("segments",a.brightness,this._optionChoices("brightnessControl"))}
        </div>`}_renderAvailableChoices(){let e=wi.filter(t=>this._has(t));return e.length===0?u:c`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${a.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${a.choicesHint}</p>
                  ${e.map(t=>this._renderChoiceGroup(t))}
              </details>`}_renderChoiceGroup(e){let t=this._isLive()?this._entity(e):void 0,n=this._wantedChoices[e]??P(t,"enabled"),s=P(t,"choices")??[],r=n!==void 0&&this._choicesUsable,o=this._present(e),d=s.map(p=>{let h=n?.includes(p)??!1,f=h&&p===o;return{label:p,active:h,pending:this._wantedChoices[e]!==void 0,usable:r&&!f,...f?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,p,!h)}}}),l=a.choiceGroups[e];return c`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${l}</div>
            ${this._renderChoices("pills",l,d)}
        </div>`}get _choicesUsable(){return!this._has("controlState")||this._value("controlState")==="available"}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let s=this._crossfeed();return j.some(r=>r.name===s)?s:void 0}let n=this._value(t[e]);return n===void 0?void 0:Re(n)}async _setChoice(e,t,n){let s=this._isLive()?this._entity(e):void 0,r=this._wantedChoices[e]??P(s,"enabled"),o=P(s,"choices"),d=this._ids[e],l=!n&&t===this._present(e);if(!r||!o||d===void 0||l||!this._choicesUsable)return;let p=this._wantedChoices,h=o.filter(f=>f===t?n:r.includes(f));p[e]=h,this.requestUpdate();try{await this.hass?.callService("topping_ble","set_enabled_choices",{choices:h},{entity_id:d})}catch{}p[e]===h&&delete p[e],this.requestUpdate()}};var We=class extends ${roles=[...L,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return ee(super.getConfigForm())}checkConfig(e){Z(e)}getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return c`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderSegments("input",a.input)}
            ${this._renderSegments("output",a.output)} ${this._renderTuning()}`}_renderSegments(e,t){return c`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("segments",t,this._routes(e))}
        </div>`}_renderTuning(){let e=this._has("peqSlotControl"),t=this._has("peqControl"),n=this._renderCurve(),s=[this._renderGainChip(),this._renderCrossfeedChip()];return!e&&!t&&n===u&&s.every(r=>r===u)?u:c`<div class="group tuning">
            <div class="label">${a.tuning}</div>
            ${e||t||n!==u?c`<div class="peq">
                      ${e||t?c`<div class="field">
                                <div class="field-head">
                                    <span>${e?a.peqProfile:a.peq}</span>
                                    ${t?this._renderSwitch("peqControl",a.peq):u}
                                </div>
                                ${e?this._renderPeqList(a.peqProfile):u}
                            </div>`:u}
                      ${n}
                  </div>`:u}
            ${s.some(r=>r!==u)?c`<div class="chips">${s}</div>`:u}
        </div>`}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,y(e??this._value("gain"),"high"),e!==void 0,x(this._entity("gainControl")),()=>this._toggleGain()):u}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&!y(e,"off"),e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):u}_renderChip(e,t,n,s,r,o,d){return c`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${s?"true":"false"}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:u}
            ?disabled=${!r}
            @click=${d}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(){let e=this._entity("peqBoost")?.attributes,t=he(e?.left),n=he(e?.right);if(!t||!n)return u;let s=this._entity("peqControl")?.state==="off",o=s?[{gain:0,filters:[]}]:bn(t,n)?[t]:[t,n];return Fe({channels:o,off:s,locale:this.hass?.locale})}};var be=-60,Ci=500,Xe=class{_host;_source;_observer;_inView=!1;_running;_failed;_state;_reason;_frame;_frequencies=[];_request;_timer;_drawnAt=-1/0;constructor(e,t){this._host=e,this._source=t,e.addController(this)}hostConnected(){this._observer=new IntersectionObserver(e=>{this._inView=e.at(-1)?.isIntersecting??!1,this._follow()}),this._observer.observe(this._host),document.addEventListener("visibilitychange",this._follow)}hostDisconnected(){this._observer?.disconnect(),this._inView=!1,document.removeEventListener("visibilitychange",this._follow),this._stop()}hostUpdated(){this._follow(),this._draw()}_follow=()=>{let e=this._host.isConnected&&this._inView&&!document.hidden?this._source():void 0;if(!e){this._stop(),this._source()||(this._failed=void 0);return}Hn(this._running,e)||Hn(this._failed,e)&&this._failed?.isAvailable===e.isAvailable||(this._stop(),this._start(e))};async _start({connection:e,entityId:t,isAvailable:n}){let s={connection:e,entityId:t};this._running=s;try{let r=await e.subscribeMessage(d=>{this._running===s&&this._receive(d)},{type:"topping_ble/subscribe_input_level",entity_id:t},{resubscribe:!1}),o=()=>Promise.resolve(r()).catch(()=>{});this._running===s?this._unsubscribe=o:o()}catch{this._running===s&&(this._running=void 0,this._failed={...s,isAvailable:n},this._show(void 0,void 0))}}_unsubscribe;_stop(){this._running&&(this._running=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._frame=void 0,clearTimeout(this._timer),this._timer=void 0,this._request!==void 0&&(cancelAnimationFrame(this._request),this._request=void 0),this._state!==void 0&&this._show("waiting",void 0))}_receive(e){let{state:t,reason:n,...s}=e??{},r=t==="running"?ki(s):void 0;typeof t!="string"||t==="running"&&!r||(this._frame=r,r&&r.frequencies.join()!==this._frequencies.join()&&(this._frequencies=r.frequencies,this._host.requestUpdate()),this._show(t,typeof n=="string"?n:void 0),this._schedule())}_show(e,t){(e!==this._state||t!==this._reason)&&(this._state=e,this._reason=t,this._host.requestUpdate())}_schedule(){if(this._request!==void 0||this._timer!==void 0)return;let t=window.matchMedia("(prefers-reduced-motion: reduce)").matches?this._drawnAt+Ci-performance.now():0;t>0?this._timer=setTimeout(()=>{this._timer=void 0,this._requestFrame()},t):this._requestFrame()}_requestFrame(){this._request=requestAnimationFrame(()=>{this._request=void 0,this._drawnAt=performance.now(),this._draw()})}_draw(){let e=this._host.shadowRoot?.querySelector(".input-level");if(!e)return;let t=this._frame,n=this._source()?.locale,s=[t?.left,t?.right,...t?.bands??[]];e.querySelectorAll(".meter").forEach((r,o)=>{let d=s[o]??be;r.style.setProperty("--level",String((d-be)/-be))}),e.querySelectorAll(".meter-value").forEach((r,o)=>{let d=s[o];r.textContent=d===void 0?"":`${d<=be?"≤ ":""}${F(d,1,n)}`})}render(){let e=this._source();if(!e||this._state===void 0)return u;let t=this._state==="running",n=s=>c`<div class="meter-row">
            <span>${s}</span>
            <div class="meter"><div></div></div>
            <span class="meter-value"></span>
        </div>`;return c`<div class="group input-level ${t?"":"idle"}">
            <div class="label">${a.inputLevel.title}</div>
            <p class="subtitle">${a.inputLevel.hint}</p>
            ${t?u:c`<p class="meter-state">${this._explain()}</p>`}
            <div class="meters" aria-hidden="true">
                ${n("L")} ${n("R")}
                <div class="bands">
                    ${this._frequencies.map(s=>c`<div class="meter" title="${E(s,0,0,e.locale)} Hz">
                                <div></div>
                            </div>`)}
                </div>
                <div class="band-names">
                    ${this._frequencies.map((s,r)=>r%6===0||r===this._frequencies.length-1?c`<span style="--at: ${r/(this._frequencies.length-1)}"
                                  >${Ei(s,e.locale)}</span
                              >`:u)}
                </div>
            </div>
        </div>`}_explain(){if(this._state==="waiting")return a.inputLevel.waiting;switch(this._reason){case"fresh_connection":return a.inputLevel.freshConnection;case"no_data":return a.inputLevel.noData;case"standby":case"no_connection":return a.controlState[this._reason]??a.unavailable;default:return a.unavailable}}};function Hn(i,e){return i?.connection===e.connection&&i.entityId===e.entityId}function Ei(i,e){return i<1e3?E(i,0,0,e):`${E(i/1e3,0,i<1e4?1:0,e)}k`}function ki({left:i,right:e,bands:t,frequencies:n}){if(!(!Ye(i)||!Ye(e)||!Array.isArray(t)||!Array.isArray(n))&&!(t.length!==n.length||t.length<2||t.length>64)&&!(!t.every(Ye)||!n.every(s=>Ye(s)&&s>0)))return{left:Rt(i),right:Rt(e),bands:t.map(Rt),frequencies:n}}function Ye(i){return typeof i=="number"&&Number.isFinite(i)}function Rt(i){return Math.min(0,Math.max(be,i))}var Je=class extends ${roles=[...L.filter(e=>!/^(volume|mute|output(Control)?$|enabled)/.test(e)),"peqControl","peqSlotControl","peqBoost","enabledPeqSlots"];_editor=this._createEditor();_level=new Xe(this,()=>{let e=this.hass?.connection,t=this._ids.input,n=this._entity("input")?.state;return e&&t&&this._isLive()&&this._config?.level!==!1?{connection:e,entityId:t,isAvailable:n!==void 0&&n!=="unavailable",locale:this.hass?.locale}:void 0});static getConfigForm(){let e=ee(super.getConfigForm()),[t,n,...s]=e.schema;return{...e,schema:[t,n,{name:"level",default:!0,selector:{boolean:{}}},...s].filter(o=>o!==void 0)}}checkConfig(e){if(Z(e),e.level!==void 0&&typeof e.level!="boolean")throw new Error("The card option level must be true or false")}getCardSize(){return 14}getGridOptions(){return{columns:12,min_columns:9}}_findEntities(){let e=this._ids.peqBoost;super._findEntities(),this._ids.peqBoost!==e&&this._editor.reset()}disconnectedCallback(){super.disconnectedCallback(),this._editor.letGo()}renderContent(e){let t=this._has("peqSlotControl"),n=this._has("peqControl");return c`${this._renderHeader(e)}
            ${t||n?c`<div class="field">
                      <div class="field-head">
                          <span>${t?a.peqProfile:a.peq}</span>
                          ${n?this._renderSwitch("peqControl",a.peq):u}
                      </div>
                      ${t?this._renderPeqList(a.peqProfile):u}
                  </div>`:u}
            ${this._editor.render(!1)} ${this._level.render()}`}};var Ze=class extends ${roles=[...L,...ze];getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:6}}renderContent(e){return c`${this._renderHeader(e)}
            <div class="pad" role="group" aria-label=${a.volume}>
                ${this._renderLevel()} ${this._renderSteps()}
            </div>
            ${this._renderRows()}
            ${this._renderActions()}`}};var Pt=class extends ${getCardSize(){return 5}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return c`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>${this._renderBar()}</div>
            ${this._renderSteps()}
            <div class="routes">
                ${this._renderRoute("input",a.input)}
                ${this._renderRoute("output",a.output)}
            </div>`}_renderRoute(e,t){return c`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderRouteList(e,t)}
        </div>`}};for(let[i,e,t]of[["topping-ble-card",Pt,"card"],["topping-ble-compact-card",je,"compactCard"],["topping-ble-medium-card",We,"mediumCard"],["topping-ble-expanded-card",Qe,"expandedCard"],["topping-ble-dial-card",Ke,"dialCard"],["topping-ble-remote-card",Ze,"remoteCard"],["topping-ble-peq-card",Je,"peqCard"]])customElements.get(i)||(customElements.define(i,e),window.customCards??=[],window.customCards.push({type:i,get name(){return a[t].name},get description(){return a[t].description},documentationURL:"https://github.com/RoniSeppala/ha-topping-ble",preview:!0}));var Fn=()=>le(document.documentElement.lang);new MutationObserver(Fn).observe(document.documentElement,{attributeFilter:["lang"]});Fn();export{Pt as ToppingBleCard};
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
