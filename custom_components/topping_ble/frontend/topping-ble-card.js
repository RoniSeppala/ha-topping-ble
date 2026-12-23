/* Generated from frontend/ by npm run build. Do not edit. */
var le=globalThis,ce=le.ShadowRoot&&(le.ShadyCSS===void 0||le.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Re=Symbol(),je=new WeakMap,Q=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==Re)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(ce&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=je.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&je.set(t,e))}return e}toString(){return this.cssText}},Ke=r=>new Q(typeof r=="string"?r:r+"",void 0,Re),W=(r,...e)=>{let t=r.length===1?r[0]:e.reduce((n,i,s)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+r[s+1],r[0]);return new Q(t,r,Re)},Qe=(r,e)=>{if(ce)r.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),i=le.litNonce;i!==void 0&&n.setAttribute("nonce",i),n.textContent=t.cssText,r.appendChild(n)}},Pe=ce?r=>r:r=>r instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return Ke(t)})(r):r;var{is:Lt,defineProperty:Mt,getOwnPropertyDescriptor:Ht,getOwnPropertyNames:Nt,getOwnPropertySymbols:Dt,getPrototypeOf:It}=Object,pe=globalThis,We=pe.trustedTypes,Ut=We?We.emptyScript:"",Vt=pe.reactiveElementPolyfillSupport,X=(r,e)=>r,Oe={toAttribute(r,e){switch(e){case Boolean:r=r?Ut:null;break;case Object:case Array:r=r==null?r:JSON.stringify(r)}return r},fromAttribute(r,e){let t=r;switch(e){case Boolean:t=r!==null;break;case Number:t=r===null?null:Number(r);break;case Object:case Array:try{t=JSON.parse(r)}catch{t=null}}return t}},Ze=(r,e)=>!Lt(r,e),Xe={attribute:!0,type:String,converter:Oe,reflect:!1,useDefault:!1,hasChanged:Ze};Symbol.metadata??=Symbol("metadata"),pe.litPropertyMetadata??=new WeakMap;var y=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=Xe){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),i=this.getPropertyDescriptor(e,n,t);i!==void 0&&Mt(this.prototype,e,i)}}static getPropertyDescriptor(e,t,n){let{get:i,set:s}=Ht(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:i,set(o){let l=i?.call(this);s?.call(this,o),this.requestUpdate(e,l,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Xe}static _$Ei(){if(this.hasOwnProperty(X("elementProperties")))return;let e=It(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(X("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(X("properties"))){let t=this.properties,n=[...Nt(t),...Dt(t)];for(let i of n)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,i]of t)this.elementProperties.set(n,i)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let i=this._$Eu(t,n);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let i of n)t.unshift(Pe(i))}else e!==void 0&&t.push(Pe(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Qe(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,n);if(i!==void 0&&n.reflect===!0){let s=(n.converter?.toAttribute!==void 0?n.converter:Oe).toAttribute(t,n.type);this._$Em=e,s==null?this.removeAttribute(i):this.setAttribute(i,s),this._$Em=null}}_$AK(e,t){let n=this.constructor,i=n._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let s=n.getPropertyOptions(i),o=typeof s.converter=="function"?{fromAttribute:s.converter}:s.converter?.fromAttribute!==void 0?s.converter:Oe;this._$Em=i;let l=o.fromAttribute(t,s.type);this[i]=l??this._$Ej?.get(i)??l,this._$Em=null}}requestUpdate(e,t,n,i=!1,s){if(e!==void 0){let o=this.constructor;if(i===!1&&(s=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??Ze)(s,t)||n.useDefault&&n.reflect&&s===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:i,wrapped:s},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),s!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,s]of this._$Ep)this[i]=s;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[i,s]of n){let{wrapped:o}=s,l=this[i];o!==!0||this._$AL.has(i)||l===void 0||this.C(i,void 0,s,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};y.elementStyles=[],y.shadowRootOptions={mode:"open"},y[X("elementProperties")]=new Map,y[X("finalized")]=new Map,Vt?.({ReactiveElement:y}),(pe.reactiveElementVersions??=[]).push("2.1.2");var Le=globalThis,Je=r=>r,ue=Le.trustedTypes,Ye=ue?ue.createPolicy("lit-html",{createHTML:r=>r}):void 0,Me="$lit$",$=`lit$${Math.random().toFixed(9).slice(2)}$`,He="?"+$,zt=`<${He}>`,P=document,J=()=>P.createComment(""),Y=r=>r===null||typeof r!="object"&&typeof r!="function",Ne=Array.isArray,st=r=>Ne(r)||typeof r?.[Symbol.iterator]=="function",qe=`[ 	
\f\r]`,Z=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,et=/-->/g,tt=/>/g,k=RegExp(`>|${qe}(?:([^\\s"'>=/]+)(${qe}*=${qe}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),nt=/'/g,it=/"/g,ot=/^(?:script|style|textarea|title)$/i,De=r=>(e,...t)=>({_$litType$:r,strings:e,values:t}),p=De(1),E=De(2),an=De(3),x=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),rt=new WeakMap,R=P.createTreeWalker(P,129);function at(r,e){if(!Ne(r)||!r.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ye!==void 0?Ye.createHTML(e):e}var dt=(r,e)=>{let t=r.length-1,n=[],i,s=e===2?"<svg>":e===3?"<math>":"",o=Z;for(let l=0;l<t;l++){let d=r[l],u,h,m=-1,_=0;for(;_<d.length&&(o.lastIndex=_,h=o.exec(d),h!==null);)_=o.lastIndex,o===Z?h[1]==="!--"?o=et:h[1]!==void 0?o=tt:h[2]!==void 0?(ot.test(h[2])&&(i=RegExp("</"+h[2],"g")),o=k):h[3]!==void 0&&(o=k):o===k?h[0]===">"?(o=i??Z,m=-1):h[1]===void 0?m=-2:(m=o.lastIndex-h[2].length,u=h[1],o=h[3]===void 0?k:h[3]==='"'?it:nt):o===it||o===nt?o=k:o===et||o===tt?o=Z:(o=k,i=void 0);let g=o===k&&r[l+1].startsWith("/>")?" ":"";s+=o===Z?d+zt:m>=0?(n.push(u),d.slice(0,m)+Me+d.slice(m)+$+g):d+$+(m===-2?l:g)}return[at(r,s+(r[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},ee=class r{constructor({strings:e,_$litType$:t},n){let i;this.parts=[];let s=0,o=0,l=e.length-1,d=this.parts,[u,h]=dt(e,t);if(this.el=r.createElement(u,n),R.currentNode=this.el.content,t===2||t===3){let m=this.el.content.firstChild;m.replaceWith(...m.childNodes)}for(;(i=R.nextNode())!==null&&d.length<l;){if(i.nodeType===1){if(i.hasAttributes())for(let m of i.getAttributeNames())if(m.endsWith(Me)){let _=h[o++],g=i.getAttribute(m).split($),C=/([.?@])?(.*)/.exec(_);d.push({type:1,index:s,name:C[2],strings:g,ctor:C[1]==="."?me:C[1]==="?"?fe:C[1]==="@"?ge:q}),i.removeAttribute(m)}else m.startsWith($)&&(d.push({type:6,index:s}),i.removeAttribute(m));if(ot.test(i.tagName)){let m=i.textContent.split($),_=m.length-1;if(_>0){i.textContent=ue?ue.emptyScript:"";for(let g=0;g<_;g++)i.append(m[g],J()),R.nextNode(),d.push({type:2,index:++s});i.append(m[_],J())}}}else if(i.nodeType===8)if(i.data===He)d.push({type:2,index:s});else{let m=-1;for(;(m=i.data.indexOf($,m+1))!==-1;)d.push({type:7,index:s}),m+=$.length-1}s++}}static createElement(e,t){let n=P.createElement("template");return n.innerHTML=e,n}};function O(r,e,t=r,n){if(e===x)return e;let i=n!==void 0?t._$Co?.[n]:t._$Cl,s=Y(e)?void 0:e._$litDirective$;return i?.constructor!==s&&(i?._$AO?.(!1),s===void 0?i=void 0:(i=new s(r),i._$AT(r,t,n)),n!==void 0?(t._$Co??=[])[n]=i:t._$Cl=i),i!==void 0&&(e=O(r,i._$AS(r,e.values),i,n)),e}var he=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,i=(e?.creationScope??P).importNode(t,!0);R.currentNode=i;let s=R.nextNode(),o=0,l=0,d=n[0];for(;d!==void 0;){if(o===d.index){let u;d.type===2?u=new V(s,s.nextSibling,this,e):d.type===1?u=new d.ctor(s,d.name,d.strings,this,e):d.type===6&&(u=new ve(s,this,e)),this._$AV.push(u),d=n[++l]}o!==d?.index&&(s=R.nextNode(),o++)}return R.currentNode=P,i}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},V=class r{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,i){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=O(this,e,t),Y(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==x&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):st(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&Y(this._$AH)?this._$AA.nextSibling.data=e:this.T(P.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,i=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=ee.createElement(at(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===i)this._$AH.p(t);else{let s=new he(i,this),o=s.u(this.options);s.p(t),this.T(o),this._$AH=s}}_$AC(e){let t=rt.get(e.strings);return t===void 0&&rt.set(e.strings,t=new ee(e)),t}k(e){Ne(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,i=0;for(let s of e)i===t.length?t.push(n=new r(this.O(J()),this.O(J()),this,this.options)):n=t[i],n._$AI(s),i++;i<t.length&&(this._$AR(n&&n._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=Je(e).nextSibling;Je(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},q=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,i,s){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=s,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=c}_$AI(e,t=this,n,i){let s=this.strings,o=!1;if(s===void 0)e=O(this,e,t,0),o=!Y(e)||e!==this._$AH&&e!==x,o&&(this._$AH=e);else{let l=e,d,u;for(e=s[0],d=0;d<s.length-1;d++)u=O(this,l[n+d],t,d),u===x&&(u=this._$AH[d]),o||=!Y(u)||u!==this._$AH[d],u===c?e=c:e!==c&&(e+=(u??"")+s[d+1]),this._$AH[d]=u}o&&!i&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},me=class extends q{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},fe=class extends q{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},ge=class extends q{constructor(e,t,n,i,s){super(e,t,n,i,s),this.type=5}_$AI(e,t=this){if((e=O(this,e,t,0)??c)===x)return;let n=this._$AH,i=e===c&&n!==c||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,s=e!==c&&(n===c||i);i&&this.element.removeEventListener(this.name,this,n),s&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},ve=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){O(this,e)}},lt={M:Me,P:$,A:He,C:1,L:dt,R:he,D:st,V:O,I:V,H:q,N:fe,U:ge,B:me,F:ve},Bt=Le.litHtmlPolyfillSupport;Bt?.(ee,V),(Le.litHtmlVersions??=[]).push("3.3.3");var ct=(r,e,t)=>{let n=t?.renderBefore??e,i=n._$litPart$;if(i===void 0){let s=t?.renderBefore??null;n._$litPart$=i=new V(e.insertBefore(J(),s),s,void 0,t??{})}return i._$AI(r),i};var Ie=globalThis,T=class extends y{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=ct(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return x}};T._$litElement$=!0,T.finalized=!0,Ie.litElementHydrateSupport?.({LitElement:T});var Gt=Ie.litElementPolyfillSupport;Gt?.({LitElement:T});(Ie.litElementVersions??=[]).push("4.2.2");var L={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},pt=r=>(...e)=>({_$litDirective$:r,values:e}),_e=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:$n}=lt;var ut=r=>r.strings===void 0;var Ft={},ht=(r,e=Ft)=>r._$AH=e;var M=pt(class extends _e{constructor(r){if(super(r),r.type!==L.PROPERTY&&r.type!==L.ATTRIBUTE&&r.type!==L.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!ut(r))throw Error("`live` bindings can only contain a single expression")}render(r){return r}update(r,[e]){if(e===x||e===c)return e;let t=r.element,n=r.name;if(r.type===L.PROPERTY){if(e===t[n])return x}else if(r.type===L.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return x}else if(r.type===L.ATTRIBUTE&&t.getAttribute(n)===e+"")return x;return ht(r),e}});var mt="topping_ble",jt={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},be=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function ft(r){return r.endsWith("Control")}var Kt=new Map(Object.entries(jt).map(([r,e])=>[e,r]));function gt(r,e,t){let n={};for(let i of Object.values(r)){if(i?.device_id!==e||i.platform!==mt)continue;let s=i.entity_id.split(".",1)[0],o=Kt.get(`${s}.${i.translation_key}`);o&&t.includes(o)&&(n[o]??=i.entity_id)}return n}function vt(r){return Object.values(r).find(e=>e?.platform===mt&&e.device_id)?.device_id}function v(r){return r&&!["unavailable","unknown",""].includes(r.state)?r:void 0}function f(r){return r?.attributes.pending===!0}var a={defaultName:"TOPPING DX5 II",unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOn:"On",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",card:{name:"TOPPING BLE",description:"Controls a TOPPING DX5 II."},compactCard:{name:"TOPPING BLE compact",description:"Power, volume, input and output in little space."},mediumCard:{name:"TOPPING BLE medium",description:"Adds the PEQ with its curve, high gain and crossfeed."},expandedCard:{name:"TOPPING BLE expanded",description:"A full control panel with a volume dial, sound and display settings."},subtitle:"DAC & Headphone Amp",online:"Online",offline:"Not connected",preamp:"Preamp",dacMode:"DAC mode",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:(r,e)=>`Calculated PEQ curve, between ${e} and ${r}`,left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:r=>`${r} theme`,brightness:"Display brightness",peqName:(r,e)=>`${r} (${e})`,peqNames:"Names of the PEQ slots",choices:"Choices on the device",choicesHint:"Only the marked choices are offered on this card, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},form:{device_id:"Device",name:"Name"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING BLE entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING BLE.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING BLE.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:r=>`Control is not supported with the present settings of the device: ${r}`};function xe(r,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(r)?0:1,i={minimumFractionDigits:n,maximumFractionDigits:n},s;try{s=new Intl.NumberFormat(t,i).format(r)}catch{s=new Intl.NumberFormat("en-GB",i).format(r)}return`${s.replace("-","−")} dB`}function ye(r){return typeof r=="number"&&Number.isFinite(r)?r:void 0}function z(r){return r!==void 0&&/^-?\d+(\.\d+)?$/.test(r)?Number(r)+0:void 0}function Ue(r){let e=ye(r?.attributes.step);return e!==void 0&&e>0?e:void 0}function _t(r,e,t){let n=Math.floor((r-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function $e(r){let e=z(r?.state),t=ye(r?.attributes.min),n=ye(r?.attributes.max),i=Ue(r);if(e===void 0||t===void 0||n===void 0||i===void 0)return;let s=ye(r?.attributes.effective_maximum_db),o=_t(Math.min(n,s??e),t,i);return o<t?void 0:{min:t,step:i,ceiling:o,level:e,limited:s!==void 0}}function te(r,e){let t=_t(e,r.min,r.step);return Math.max(r.min,Math.min(t,r.ceiling))}function H(r,e,t){let n=te(r,e+t*r.step);return(n-e)*t>0?n:void 0}var bt=["powerControl","muteControl","volumeControl","inputControl","outputControl"];function xt(r){let e=v(r("controlState")),t=e?.state;if(e&&t!=="available"){let i=e.attributes.detail;return t==="unsupported_setting"&&typeof i=="string"&&i?a.unsupportedSetting(i):Object.hasOwn(a.controlState,t??"")?a.controlState[t??""]:a.notice.unknownState}if(!e&&!bt.some(i=>v(r(i))))return a.notice.unreachable;let n=$e(v(r("volumeControl")));if(r("volumeControl")&&!n){if(v(r("outputMode"))?.state==="DAC")return a.notice.fixedVolume;if((v(r("muteControl"))??r("mute"))?.state==="on")return a.notice.muted}return bt.some(i=>r(i)&&!v(r(i)))?(v(r("powerControl"))??r("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:r("volumeControl")&&!n?a.notice.unavailable:n&&!n.limited?a.notice.noLimit:void 0}var Qt=100,B=class extends T{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=be;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_ignoreSlider=!1;_releaseTimer;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_ble"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){let t=vt(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let i=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&(!i||t?.devices[i]===e?.devices[i])&&Object.values(this._ids).every((s,o)=>this._seen[o]===e?.states[s]))return;this._seen=Object.values(this._ids).map(s=>e?.states[s]),this._checkVolume(),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._forgetVolume()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?gt(this._hass.entities,e,this.roles):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(ft(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}async _call(e,t,n={}){let i=this._ids[e];if(i===void 0||!this._hass)return!1;let s=i.split(".",1)[0];try{return await this._hass.callService(s,t,n,{entity_id:i}),!0}catch{return!1}finally{this.requestUpdate()}}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e),i=n?.state,s=t!==i||t!==(this._requested[e]??i);if(!G(n)?.includes(t)||!s){this.requestUpdate();return}let o=this._requested;o[e]=t,await this._call(e,"select_option",{option:t}),o[e]===t&&delete o[e]}_volume(){return $e(v(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._drag,n=(this._entity("outputControl")??this._entity("output"))?.state,i=n!==this._output;this._output=n,t&&(!e||i||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let s=this._request;if(s&&e?.level!==s.level){let o=e?s.targets.indexOf(e.level):-1;e&&o>=0?(s.level=e.level,s.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){this._drag&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),window.removeEventListener("pointerup",this._endGesture),this._drag=void 0,this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let i=++n.calls;this.requestUpdate();let s=await this._call("volumeControl","set_value",{value:t});this._request===n&&(!s||i===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&H(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_startGesture(e){clearTimeout(this._releaseTimer),this._ignoreSlider=!1,e.type==="pointerdown"&&(this._drag=void 0,window.addEventListener("pointerup",this._endGesture,{once:!0}))}_endGesture=()=>{clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>{this._drag=void 0},Qt)};_dragVolume(e){let t=e.target,n=this._volume(),i=z(t.value);if(this._ignoreSlider||!n||i===void 0){this.requestUpdate();return}this._drag=this._drag?{...this._drag,value:i}:{value:i,top:Number(t.max),range:n}}_releaseVolume(){let e=this._drag;this._drag=void 0,this._ignoreSlider=!1,this.requestUpdate();let t=this._volume();if(!e||!t)return;let n=this._request?.target??t.level,i=te(t,e.value);e.value!==n&&i!==n&&this._setVolume(t,i)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:z(this._entity("volume")?.state),i=n===void 0?a.unknown:xe(n,Ue(e),this._hass?.locale?.language),s=N(this._entity("muteControl")),o=(s??this._entity("mute"))?.state,l=o==="on",d=t!==void 0&&(this._request!==void 0||f(e));return{range:t,shown:n,level:i,mute:s,muteState:o,muted:l,pending:d}}render(){let e=this._hass,t=this._config;if(!e||!t)return c;let n=t.device_id?e.devices[t.device_id]:void 0,i=t.name||n?.name_by_user||n?.name||a.defaultName;if(Object.keys(this._ids).length===0)return p`<ha-card>
                <div class="content">
                    <h2 class="name">${i}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let s=this._isLive()?xt(o=>this._entity(o)):a.notice.disconnected;return p`<ha-card>
            <div class=${this.contentClass()} @keydown=${Wt}>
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
            .value=${M(String(t))}
            @pointerdown=${this._startGesture}
            @keydown=${this._startGesture}
            @keyup=${this._endGesture}
            @blur=${this._endGesture}
            @input=${this._dragVolume}
            @change=${this._releaseVolume}
            @pointercancel=${this._cancelDrag}
            @touchcancel=${this._cancelDrag}
        />`}};function N(r){return r?.state==="on"||r?.state==="off"?r:void 0}function G(r){let e=v(r)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===r?.state)?e:void 0}function Wt(r){r.repeat&&r.target.localName==="button"&&r.preventDefault()}function we(r){let e=r.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(r.key)||r.key.length===1&&r.key!==" "&&!r.ctrlKey&&!r.metaKey)||Xt(e))){r.preventDefault();try{e.showPicker()}catch{}}}function Xt(r){try{return r.matches(":open")}catch{return!1}}function yt(r,e,t){return t.map(n=>({name:ne(n),label:n,type:r,role:e}))}var D=[...yt("C presets","crossfeedCControl",["C1: Small Room","C2: Studio"]),...yt("S presets","crossfeedSControl",["S1: Improved","S2: bs2b-Default","S3: bs2b-ChuMoy","S4: bs2b-JanMeier"])];function ne(r){return r.split(":",1)[0]}var $t=W`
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
        padding: 0 10px 0 8px;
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
        padding: 0 30px 0 12px;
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
        padding: 0 14px 0 10px;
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
        padding: 0 18px 0 14px;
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
`;var Zt={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"},Ve=["EQ1","EQ2","EQ3","EQ4","EQ5","EQ6","EQ7"],ie=[...be,"samplingRate","enabledInputs","enabledOutputs"];function Jt(r,e){return r==="input"?Zt[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}var A=class extends B{static styles=$t;roles=ie;_crossfeedType="C presets";_wantedCrossfeed;_has(e){return this._ids[e]!==void 0}get _power(){return(N(this._entity("powerControl"))??v(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return v(this._entity(e))?.state}_enabled(e){return I(this._entity(e),"enabled")}_offered(e,t,n){let i=this._enabled(t);return i?e.filter(s=>i.includes(ne(s))||s===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=z(this._value("samplingRate"));return[this._value("input")??this._value("inputControl"),t===void 0?void 0:`${this._number(t)} kHz`].filter(Boolean).join(" · ")}_number(e){try{return new Intl.NumberFormat(this.hass?.locale?.language).format(e)}catch{return String(e)}}_renderBadge(){return p`<div class="badge" aria-hidden="true">
            <ha-icon icon="mdi:audio-video"></ha-icon>
        </div>`}_renderDot(){return p`<span class="dot" aria-hidden="true"></span>`}_renderPowerButton(){return this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high";return this._renderRoundButton("muteControl",e,a.mute,t)}_renderRoundButton(e,t,n,i){if(!this._has(e))return c;let s=N(this._entity(e));return p`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${n}
            aria-pressed=${t==="on"?"true":"false"}
            aria-busy=${f(s)?"true":"false"}
            ?disabled=${!s}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${i} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{level:e,muted:t,pending:n,mute:i}=this._volumeView(),s=n||f(i);return p`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${s?"true":"false"}
            title=${s?a.unconfirmed:c}
            >${t?p`${a.muted} <span class="muted-level">${e}</span>`:e}</span
        >`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_routes(e){let t=`${e}Control`,n=this._entity(t),i=G(n),s=i?n?.state:this._value(e)??n?.state,o=s!==void 0&&!["unavailable","unknown"].includes(s);return(i??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??(o?[s]:[])).map(d=>({label:d,icon:Jt(e,d),active:d===s,pending:d===s&&f(n),usable:i!==void 0,choose:()=>{this._selectOption(t,d)}}))}_optionChoices(e){let t=this._entity(e);return(G(t)??[]).map(n=>({label:n,active:n===t?.state,pending:n===t?.state&&f(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,i=""){let s=n.length>4?Math.ceil(n.length/2):n.length||1;return p`<div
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
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let s=(o,l)=>({label:l,active:!1,pending:f(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[s("turn_off",a.off),s("turn_on",a.on)],`small ${e}`)}let i=N(n);return ze(e,t,i?.state==="on",i,()=>this._toggle(e))}_renderList(e,t,n,i,s,o,l){let d=n.some(([u])=>u===i);return p`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            ?disabled=${!s}
            @keydown=${we}
            @change=${u=>{l(u.currentTarget.value),this.requestUpdate()}}
        >
            ${d?c:p`<option value="" disabled .selected=${M(!0)}>
                      ${s?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([u,h])=>p`<option value=${u} .selected=${M(u===i)}>
                        ${h}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,i=s=>s){let s=this._entity(e),o=I(s,"options"),l=s!==void 0&&s.state!=="unavailable"&&o!==void 0,d=v(s)?.state,u=l?this._offered(o,n,d):[];return this._renderList(e,t,u.map(h=>[h,i(h)]),d,l,f(s),h=>{d===void 0&&o?.includes(h)?this._call(e,"select_option",{option:h}):this._selectOption(e,h)})}_renderPeqList(e){let t=this._config?.peq_names;return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",n=>{let i=t?.[n]?.trim();return i?a.peqName(i,n):n})}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");return e==="Off"?"Off":(e!==void 0&&(this._crossfeedType=e),D.find(t=>t.type===e&&this._value(t.role)===t.label)?.name)}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>f(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=D.filter(({name:s,role:o})=>this._has(o)&&(!t||t.includes(s)||s===e)).map(({name:s,label:o})=>[s,o]),i=this._value("crossfeedTypeControl")!==void 0;return this._renderList("crossfeed",a.crossfeed,i?[["Off",a.off],...n]:[],e,i,this._crossfeedPending,s=>{this._chooseCrossfeed(s)})}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=this._value("crossfeedTypeControl"),i=D.find(h=>h.name===e);if(e===t||n===void 0||!i&&e!=="Off")return;let s=this._wantedCrossfeed!==void 0,o=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let l=i?.type??"Off",d=!0;(n!==l||s)&&(d=await this._call("crossfeedTypeControl","select_option",{option:l}));let u=this._wantedCrossfeed===e&&this._ids===o&&this._isLive();d&&i&&u&&await this._call(i.role,"select_option",{option:i.label}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=D.filter(({name:n})=>e?.includes(n)).map(({type:n})=>n);return t.includes(this._crossfeedType)?this._crossfeedType:t[0]??this._crossfeedType}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,e!==void 0&&this._selectOption("crossfeedTypeControl",e==="Off"?this._kind():"Off")}_toggleGain(){this._selectOption("gainControl",this._value("gainControl")==="High"?"Low":"High")}};function ze(r,e,t,n,i,s=f(n)){return p`<button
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
    </button>`}function I(r,e){let t=r?.state==="unavailable"?void 0:r?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function Ce({peq_names:r}){if(r!==void 0){if(typeof r!="object"||r===null||Array.isArray(r))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(r)){if(!Ve.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function Ee(r){return{schema:[...r.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:Ve.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>Ve.includes(e.name)?e.name:r.computeLabel(e)}}var Te=class extends A{getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return p`<div class="header">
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
        </div>`}};var wt=120,re=92,oe=135,se=270,Ct=46,Yt=Object.keys(a.choiceGroups),Ae=class extends A{roles=[...ie,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","brightnessControl","themeControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];_turn;_wantedChoices={};static getConfigForm(){return Ee(super.getConfigForm())}checkConfig(e){Ce(e)}getCardSize(){return 14}getGridOptions(){return{columns:12,min_columns:9}}disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_findEntities(){super._findEntities(),this._wantedChoices={}}contentClass(){return`${super.contentClass()} expanded`}renderContent(e){return p`<div class="header">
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
            ${this._renderDisplay()} ${this._renderAvailableChoices()}`}_status(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=this._value("outputMode"),n=t==="PRE"?a.preamp:t==="DAC"?a.dacMode:void 0;return[a.online,n].filter(Boolean).join(" · ")}_renderDial(){let{range:e,shown:t,level:n,muted:i,pending:s,mute:o}=this._volumeView(),l=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),d=this._share(),[u,h]=ae(oe+d*se,re),m=s||f(o),_=E`
            ${Array.from({length:Ct},(C,j)=>{let U=j/(Ct-1),[b,K]=ae(oe+U*se,108),[de,Ot]=ae(oe+U*se,j%5?112:116),qt=e!==void 0&&U<=d;return E`<line class=${qt?"tick lit":"tick"}
                    x1=${b} y1=${K} x2=${de} y2=${Ot}></line>`})}
            <path class="arc" d=${Tt}></path>
            ${d>0?E`<path class="arc value" d=${Tt} pathLength="100"
                      stroke-dasharray="${d*100} 200"></path>`:c}
            ${e?E`<circle class="handle" cx=${u} cy=${h} r="11"></circle>
                      <circle class="grip" cx=${u} cy=${h} r="24"
                          @pointerdown=${this._startTurn}></circle>`:c}`,g=p`<svg viewBox="0 0 240 240" aria-hidden="true">${_}</svg>`;return p`<div class="dial ${e?"":"fixed"}" role="group" aria-label=${a.volume}>
            ${e&&t!==void 0?p`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${a.volume}
                      aria-valuemin=${e.min}
                      aria-valuemax=${l}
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
                    aria-busy=${m?"true":"false"}
                    title=${m?a.unconfirmed:c}
                >
                    ${i?a.muted:n}
                </div>
                <div class="caption">
                    ${i?p`<span class="muted-level">${n}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),i=this._angleOf(e);if(this._turn||!t||n===void 0||i===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let s=Math.max(t.ceiling,n),o=s>t.min?(n-t.min)/(s-t.min):0;this._turn={pointer:e.pointerId,angle:i,position:o},this._drag={value:n,top:s,range:t},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let i=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||i===void 0)return;let s=(i-t.angle+540)%360-180;if(Math.abs(s)>90)return;t.angle=i,t.position+=s/se;let{range:o,top:l}=n,d=Math.min(1,Math.max(0,t.position)),u=te(o,o.min+d*(l-o.min)+o.step/2);this._drag={...n,value:u}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),i=e.clientY-(t.top+t.height/2);return Math.hypot(n,i)<t.width*.12?void 0:Math.atan2(i,n)*180/Math.PI}_pressKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:i}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||i===void 0))return;let s=t>0?1:-1,o=i;for(let u=0;u<Math.abs(t);u++)o=H(n,o,s)??o;let l=this._drag?.range??n,d=this._drag?.top??Math.max(n.ceiling,i);this._drag={value:o,top:d,range:l}}_releaseKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}_renderSteps(){let{range:e,shown:t,mute:n}=this._volumeView(),i=(s,o,l)=>p`<button
                type="button"
                class="step ${o}"
                aria-label=${l}
                title=${l}
                ?disabled=${!e}
                aria-disabled=${!e||t===void 0||H(e,t,s)===void 0?"true":"false"}
                @click=${()=>this._stepVolume(s)}
            >
                <ha-icon icon="mdi:${o}" aria-hidden="true"></ha-icon>
            </button>`;return p`<div class="steps">
            ${this._has("volumeControl")?i(-1,"minus",a.volumeDown):c}
            ${this._has("muteControl")?p`<button
                      type="button"
                      class="step muteControl"
                      aria-pressed=${n?.state==="on"?"true":"false"}
                      aria-busy=${f(n)?"true":"false"}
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
            ${Et(n,t)}
            ${this._renderChoices("tiles",t,this._routes(e))}
        </div>`}_renderSound(){let e=this._value("crossfeedTypeControl"),t=this._value("gainControl"),n=[this._has("peqControl")?p`<div class="panel peq-panel">
                      <span class="panel-label">${a.peq}</span>
                      ${this._renderSwitch("peqControl",a.peq)}
                  </div>`:c,this._has("peqSlotControl")?p`<div class="panel stacked">
                      <span class="panel-label">${a.preset}</span>
                      ${this._renderPeqList(a.preset)}
                  </div>`:c].filter(s=>s!==c),i=[this._has("gainControl")?p`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${t==="High"?"high":""}`)}
                  </div>`:c,this._has("crossfeedTypeControl")?p`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${ze("crossfeed",a.crossfeed,e!==void 0&&e!=="Off",e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:c,this._has("filterControl")?p`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:c].filter(s=>s!==c);return n.length+i.length===0?c:p`<div class="group sound">
                  ${Et("mdi:equalizer",a.sound)}
                  ${n.length?p`<div class="panels two">${n}</div>`:c}
                  ${i.length?p`<div class="panels three">${i}</div>`:c}
              </div>`}_renderDisplay(){if(!this._has("brightnessControl"))return c;let e=this._value("themeControl");return p`<div class="display">
            <ha-icon icon="mdi:brightness-6" aria-hidden="true"></ha-icon>
            <div class="titles">
                <div class="panel-label">${a.display}</div>
                ${e?p`<div class="subtitle">${a.theme(e)}</div>`:c}
            </div>
            ${this._renderChoices("segments",a.brightness,this._optionChoices("brightnessControl"))}
        </div>`}_renderAvailableChoices(){let e=Yt.filter(t=>this._has(t));return e.length===0?c:p`<details class="choices">
                  <summary>
                      <ha-icon icon="mdi:tune-vertical" aria-hidden="true"></ha-icon>
                      <span>${a.choices}</span>
                      <ha-icon class="arrow" icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
                  </summary>
                  <p class="subtitle">${a.choicesHint}</p>
                  ${e.map(t=>this._renderChoiceGroup(t))}
              </details>`}_renderChoiceGroup(e){let t=this._isLive()?this._entity(e):void 0,n=this._wantedChoices[e]??I(t,"enabled"),i=I(t,"choices")??[],s=n!==void 0&&(!this._has("controlState")||this._value("controlState")==="available"),o=this._present(e),l=i.map(u=>{let h=n?.includes(u)??!1,m=h&&u===o;return{label:u,active:h,pending:this._wantedChoices[e]!==void 0,usable:s&&!m,...m?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,u,!h)}}}),d=a.choiceGroups[e];return p`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${d}</div>
            ${this._renderChoices("pills",d,l)}
        </div>`}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let i=this._crossfeed();return D.some(s=>s.name===i)?i:void 0}let n=this._value(t[e]);return n===void 0?void 0:ne(n)}async _setChoice(e,t,n){let i=this._isLive()?this._entity(e):void 0,s=this._wantedChoices[e]??I(i,"enabled"),o=I(i,"choices"),l=this._ids[e];if(!s||!o||l===void 0||!n&&t===this._present(e))return;let d=this._wantedChoices,u=o.filter(h=>h===t?n:s.includes(h));d[e]=u,this.requestUpdate();try{await this.hass?.callService("topping_ble","set_enabled_choices",{choices:u},{entity_id:l})}catch{}d[e]===u&&delete d[e],this.requestUpdate()}};function Et(r,e){return p`<div class="head"><ha-icon icon=${r} aria-hidden="true"></ha-icon>${e}</div>`}function ae(r,e){let t=r*Math.PI/180,n=i=>Math.round(i*100)/100;return[n(wt+e*Math.cos(t)),n(wt+e*Math.sin(t))]}var Tt=(()=>{let[r,e]=ae(oe,re),[t,n]=ae(oe+se,re);return`M${r} ${e}A${re} ${re} 0 1 1 ${t} ${n}`})();function Be(r){if(typeof r!="object"||r===null)return;let{gain_enabled:e,gain_db:t,filters:n}=r;if(typeof e!="boolean"||!Array.isArray(n)||e&&!Se(t))return;let i={gain:e?t:0,filters:[]};for(let s of n){if(s?.enabled===!1)continue;let{enabled:o,type:l,gain_db:d,frequency_hz:u,q:h}=s??{};if(o!==!0||l!=="Peaking"&&l!=="Low shelf"&&l!=="High shelf"||!Se(d)||!Se(u)||!Se(h)||u<=0||h<=0)return;i.filters.push({type:l,gain:d,frequency:u,q:h})}return i}function Se(r){return typeof r=="number"&&Number.isFinite(r)}function en(r,e){return r.filters.reduce((t,n)=>t+tn(n,e),r.gain)}function tn({type:r,gain:e,frequency:t,q:n},i){let s=10**(e/40),o=i/t,l=o*o,d,u;if(r==="Peaking")d=[1-l,o*s/n],u=[1-l,o/(s*n)];else{let m=Math.sqrt(s)/n*o,_=[s-l,m],g=[1-s*l,m];[d,u]=r==="Low shelf"?[_,g]:[g,_]}let h=Math.hypot(...d)/Math.hypot(...u);return 20*Math.log10(h*(r==="Peaking"?1:s))}function At(r,e){return Array.from({length:e},(t,n)=>en(r,20*(2e4/20)**(n/(e-1))))}function St(r,e){return JSON.stringify(r)===JSON.stringify(e)}var F=240,S=84,kt=121,Rt=[[20,"20"],[100,"100"],[1e3,"1k"],[1e4,"10k"]],ke=class extends A{roles=[...ie,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return Ee(super.getConfigForm())}checkConfig(e){Ce(e)}getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:9}}contentClass(){return`${super.contentClass()} medium`}renderContent(e){return p`<div class="header">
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
        </div>`}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,(e??this._value("gain"))==="High",e!==void 0,f(this._entity("gainControl")),()=>this._toggleGain()):c}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&e!=="Off",e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):c}_renderChip(e,t,n,i,s,o,l){return p`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${i?"true":"false"}
            aria-busy=${o?"true":"false"}
            ?disabled=${!s}
            @click=${l}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(){let e=this._entity("peqBoost")?.attributes,t=Be(e?.left),n=Be(e?.right);if(!t||!n)return c;let i=this._entity("peqControl")?.state==="off",l=(i?[{gain:0,filters:[]}]:St(t,n)?[t]:[t,n]).map(b=>At(b,kt)),d=l.flat(),u=Math.max(...d),h=Math.min(...d),m=Math.max(6,Math.ceil(Math.max(u,-h)/3)*3),_=b=>S/2-b/m*(S/2-6),g=b=>Math.log10(b/20)/3*F,C=b=>xe(b,void 0,this.hass?.locale?.language),j=b=>b.map((K,de)=>`${de?"L":"M"}${(de/(kt-1)*F).toFixed(1)} ${_(K).toFixed(1)}`).join(""),U=j(l[0]);return p`<figure class="curve ${i?"dimmed":""}">
            <svg
                viewBox="0 0 ${F} ${S}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${i?`${a.curve}: ${a.off}`:a.curveOf(C(u),C(h))}
            >
                ${Rt.slice(1).map(([b])=>E`<line class="grid" x1=${g(b)} x2=${g(b)} y1="0" y2=${S}></line>`)}
                <line class="grid" x1="0" x2=${F} y1=${S/2} y2=${S/2}></line>
                <path class="area" d="${U}L${F} ${S/2}L0 ${S/2}Z"></path>
                ${l[1]?E`<path class="line second" d=${j(l[1])}></path>`:c}
                <path class="line" d=${U}></path>
            </svg>
            <span class="scale top" aria-hidden="true">+${m}</span>
            <span class="scale bottom" aria-hidden="true">−${m} dB</span>
            <figcaption aria-hidden="true">
                ${Rt.map(([b,K])=>p`<span style="--at: ${g(b)/F}">${K}</span>`)}
            </figcaption>
        </figure>`}};var Pt=W`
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
`;var Fe=class extends B{static styles=Pt;getCardSize(){return 6}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return p`${this._renderHeader(e)} ${this._renderVolume()}
            <div class="routes">
                ${this._renderRoute("input",a.input)}
                ${this._renderRoute("output",a.output)}
            </div>`}_renderHeader(e){let t=N(this._entity("powerControl")),n=(t??this._entity("power"))?.state,i=n==="on"?a.powerOn:n==="off"?a.powerOff:a.unknown;return p`<div class="row">
            <div class="grow">
                <h2 class="name">${e}</h2>
                <div class="status secondary">
                    <span class="visually-hidden">${a.power}: </span>${i}
                    ${Ge(f(t))}
                </div>
            </div>
            ${t?this._renderToggle("powerControl",t,a.power,"mdi:power"):c}
        </div>`}_renderToggle(e,t,n,i){return p`<button
            type="button"
            class=${e}
            aria-label=${n}
            title=${n}
            aria-pressed=${t.state==="on"?"true":"false"}
            aria-busy=${f(t)?"true":"false"}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${i} aria-hidden="true"></ha-icon>
        </button>`}_renderVolume(){let{range:e,shown:t,level:n,mute:i,muteState:s,muted:o,pending:l}=this._volumeView();return p`<div class="volume" role="group" aria-label=${a.volume}>
            <div class="row">
                <div class="grow">
                    <div class="secondary">
                        ${a.volume}${o?p` <span class="muted-level">${n}</span>`:c}
                        ${Ge(l||f(i))}
                    </div>
                    <div class="level" aria-live=${this._drag?"off":"polite"}>${o?p`<ha-icon icon="mdi:volume-off" aria-hidden="true"></ha-icon
                                  >${a.muted}`:n}</div>
                    ${o||s==="off"?c:p`<div class="mute-text secondary">${a.muteUnknown}</div>`}
                </div>
                ${i?this._renderToggle("muteControl",i,a.mute,i.state==="on"?"mdi:volume-off":"mdi:volume-high"):c}
            </div>
            ${e&&t!==void 0?this._renderSlider(e,t,n,l):c}
        </div>`}_renderSlider(e,t,n,i){let s=(o,l,d)=>p`<button
                type="button"
                class=${l}
                aria-label=${d}
                title=${d}
                aria-disabled=${H(e,t,o)===void 0?"true":"false"}
                @click=${()=>this._stepVolume(o)}
            >
                <ha-icon icon="mdi:${l}" aria-hidden="true"></ha-icon>
            </button>`;return p`<div class="row slider">
            ${s(-1,"minus",a.volumeDown)}
            ${this._renderRange(e,t,n,i)}
            ${s(1,"plus",a.volumeUp)}
        </div>`}_renderRoute(e,t){let n=`${e}Control`,i=this._entity(n),s=G(i);if(!s){let l=v(this._entity(e))?.state??a.unknown;return p`<div class=${e}>
                <div class="secondary">${t}</div>
                <div class="value">${l}</div>
            </div>`}let o=f(i);return p`<div class=${e}>
            <div class="secondary">
                <label for=${e}>${t}</label> ${Ge(o)}
            </div>
            <select
                id=${e}
                aria-busy=${o?"true":"false"}
                @keydown=${we}
                @change=${l=>this._selectOption(n,l.currentTarget.value)}
            >
                ${s.map(l=>p`<option
                            value=${l}
                            .selected=${M(l===i?.state)}
                        >
                            ${l}
                        </option>`)}
            </select>
        </div>`}};function Ge(r){return r?p`<span class="unconfirmed">${a.unconfirmed}</span>`:c}for(let[r,e,t,n]of[["topping-ble-card",Fe,a.card.name,a.card.description],["topping-ble-compact-card",Te,a.compactCard.name,a.compactCard.description],["topping-ble-medium-card",ke,a.mediumCard.name,a.mediumCard.description],["topping-ble-expanded-card",Ae,a.expandedCard.name,a.expandedCard.description]])customElements.get(r)||(customElements.define(r,e),window.customCards??=[],window.customCards.push({type:r,name:t,description:n,documentationURL:"https://github.com/RoniSeppala/ha-topping-ble",preview:!0}));export{Fe as ToppingBleCard};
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
