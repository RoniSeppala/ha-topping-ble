/* Generated from frontend/ by npm run build. Do not edit. */
var Le=globalThis,Oe=Le.ShadowRoot&&(Le.ShadyCSS===void 0||Le.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,vt=Symbol(),Jt=new WeakMap,fe=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==vt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(Oe&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=Jt.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&Jt.set(t,e))}return e}toString(){return this.cssText}},Xt=i=>new fe(typeof i=="string"?i:i+"",void 0,vt),bt=(i,...e)=>{let t=i.length===1?i[0]:e.reduce((n,r,s)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+i[s+1],i[0]);return new fe(t,i,vt)},en=(i,e)=>{if(Oe)i.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),r=Le.litNonce;r!==void 0&&n.setAttribute("nonce",r),n.textContent=t.cssText,i.appendChild(n)}},yt=Oe?i=>i:i=>i instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return Xt(t)})(i):i;var{is:ci,defineProperty:ui,getOwnPropertyDescriptor:pi,getOwnPropertyNames:hi,getOwnPropertySymbols:fi,getPrototypeOf:mi}=Object,Me=globalThis,tn=Me.trustedTypes,gi=tn?tn.emptyScript:"",_i=Me.reactiveElementPolyfillSupport,me=(i,e)=>i,xt={toAttribute(i,e){switch(e){case Boolean:i=i?gi:null;break;case Object:case Array:i=i==null?i:JSON.stringify(i)}return i},fromAttribute(i,e){let t=i;switch(e){case Boolean:t=i!==null;break;case Number:t=i===null?null:Number(i);break;case Object:case Array:try{t=JSON.parse(i)}catch{t=null}}return t}},rn=(i,e)=>!ci(i,e),nn={attribute:!0,type:String,converter:xt,reflect:!1,useDefault:!1,hasChanged:rn};Symbol.metadata??=Symbol("metadata"),Me.litPropertyMetadata??=new WeakMap;var O=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=nn){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&ui(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:s}=pi(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:r,set(o){let l=r?.call(this);s?.call(this,o),this.requestUpdate(e,l,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??nn}static _$Ei(){if(this.hasOwnProperty(me("elementProperties")))return;let e=mi(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(me("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(me("properties"))){let t=this.properties,n=[...hi(t),...fi(t)];for(let r of n)this.createProperty(r,t[r])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,r]of t)this.elementProperties.set(n,r)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let r=this._$Eu(t,n);r!==void 0&&this._$Eh.set(r,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let r of n)t.unshift(yt(r))}else e!==void 0&&t.push(yt(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return en(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&n.reflect===!0){let s=(n.converter?.toAttribute!==void 0?n.converter:xt).toAttribute(t,n.type);this._$Em=e,s==null?this.removeAttribute(r):this.setAttribute(r,s),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let s=n.getPropertyOptions(r),o=typeof s.converter=="function"?{fromAttribute:s.converter}:s.converter?.fromAttribute!==void 0?s.converter:xt;this._$Em=r;let l=o.fromAttribute(t,s.type);this[r]=l??this._$Ej?.get(r)??l,this._$Em=null}}requestUpdate(e,t,n,r=!1,s){if(e!==void 0){let o=this.constructor;if(r===!1&&(s=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??rn)(s,t)||n.useDefault&&n.reflect&&s===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:s},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),s!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),r===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,s]of this._$Ep)this[r]=s;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[r,s]of n){let{wrapped:o}=s,l=this[r];o!==!0||this._$AL.has(r)||l===void 0||this.C(r,void 0,s,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};O.elementStyles=[],O.shadowRootOptions={mode:"open"},O[me("elementProperties")]=new Map,O[me("finalized")]=new Map,_i?.({ReactiveElement:O}),(Me.reactiveElementVersions??=[]).push("2.1.2");var wt=globalThis,sn=i=>i,Ne=wt.trustedTypes,on=Ne?Ne.createPolicy("lit-html",{createHTML:i=>i}):void 0,Ct="$lit$",M=`lit$${Math.random().toFixed(9).slice(2)}$`,Et="?"+M,vi=`<${Et}>`,K=document,_e=()=>K.createComment(""),ve=i=>i===null||typeof i!="object"&&typeof i!="function",Tt=Array.isArray,pn=i=>Tt(i)||typeof i?.[Symbol.iterator]=="function",$t=`[ 	
\f\r]`,ge=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,an=/-->/g,ln=/>/g,z=RegExp(`>|${$t}(?:([^\\s"'>=/]+)(${$t}*=${$t}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),dn=/'/g,cn=/"/g,hn=/^(?:script|style|textarea|title)$/i,kt=i=>(e,...t)=>({_$litType$:i,strings:e,values:t}),c=kt(1),R=kt(2),sr=kt(3),C=Symbol.for("lit-noChange"),u=Symbol.for("lit-nothing"),un=new WeakMap,j=K.createTreeWalker(K,129);function fn(i,e){if(!Tt(i)||!i.hasOwnProperty("raw"))throw Error("invalid template strings array");return on!==void 0?on.createHTML(e):e}var mn=(i,e)=>{let t=i.length-1,n=[],r,s=e===2?"<svg>":e===3?"<math>":"",o=ge;for(let l=0;l<t;l++){let d=i[l],p,f,h=-1,m=0;for(;m<d.length&&(o.lastIndex=m,f=o.exec(d),f!==null);)m=o.lastIndex,o===ge?f[1]==="!--"?o=an:f[1]!==void 0?o=ln:f[2]!==void 0?(hn.test(f[2])&&(r=RegExp("</"+f[2],"g")),o=z):f[3]!==void 0&&(o=z):o===z?f[0]===">"?(o=r??ge,h=-1):f[1]===void 0?h=-2:(h=o.lastIndex-f[2].length,p=f[1],o=f[3]===void 0?z:f[3]==='"'?cn:dn):o===cn||o===dn?o=z:o===an||o===ln?o=ge:(o=z,r=void 0);let g=o===z&&i[l+1].startsWith("/>")?" ":"";s+=o===ge?d+vi:h>=0?(n.push(p),d.slice(0,h)+Ct+d.slice(h)+M+g):d+M+(h===-2?l:g)}return[fn(i,s+(i[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},be=class i{constructor({strings:e,_$litType$:t},n){let r;this.parts=[];let s=0,o=0,l=e.length-1,d=this.parts,[p,f]=mn(e,t);if(this.el=i.createElement(p,n),j.currentNode=this.el.content,t===2||t===3){let h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(r=j.nextNode())!==null&&d.length<l;){if(r.nodeType===1){if(r.hasAttributes())for(let h of r.getAttributeNames())if(h.endsWith(Ct)){let m=f[o++],g=r.getAttribute(h).split(M),b=/([.?@])?(.*)/.exec(m);d.push({type:1,index:s,name:b[2],strings:g,ctor:b[1]==="."?He:b[1]==="?"?Ie:b[1]==="@"?Ue:Q}),r.removeAttribute(h)}else h.startsWith(M)&&(d.push({type:6,index:s}),r.removeAttribute(h));if(hn.test(r.tagName)){let h=r.textContent.split(M),m=h.length-1;if(m>0){r.textContent=Ne?Ne.emptyScript:"";for(let g=0;g<m;g++)r.append(h[g],_e()),j.nextNode(),d.push({type:2,index:++s});r.append(h[m],_e())}}}else if(r.nodeType===8)if(r.data===Et)d.push({type:2,index:s});else{let h=-1;for(;(h=r.data.indexOf(M,h+1))!==-1;)d.push({type:7,index:s}),h+=M.length-1}s++}}static createElement(e,t){let n=K.createElement("template");return n.innerHTML=e,n}};function W(i,e,t=i,n){if(e===C)return e;let r=n!==void 0?t._$Co?.[n]:t._$Cl,s=ve(e)?void 0:e._$litDirective$;return r?.constructor!==s&&(r?._$AO?.(!1),s===void 0?r=void 0:(r=new s(i),r._$AT(i,t,n)),n!==void 0?(t._$Co??=[])[n]=r:t._$Cl=r),r!==void 0&&(e=W(i,r._$AS(i,e.values),r,n)),e}var Fe=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??K).importNode(t,!0);j.currentNode=r;let s=j.nextNode(),o=0,l=0,d=n[0];for(;d!==void 0;){if(o===d.index){let p;d.type===2?p=new X(s,s.nextSibling,this,e):d.type===1?p=new d.ctor(s,d.name,d.strings,this,e):d.type===6&&(p=new De(s,this,e)),this._$AV.push(p),d=n[++l]}o!==d?.index&&(s=j.nextNode(),o++)}return j.currentNode=K,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},X=class i{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=u,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=W(this,e,t),ve(e)?e===u||e==null||e===""?(this._$AH!==u&&this._$AR(),this._$AH=u):e!==this._$AH&&e!==C&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):pn(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==u&&ve(this._$AH)?this._$AA.nextSibling.data=e:this.T(K.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=be.createElement(fn(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let s=new Fe(r,this),o=s.u(this.options);s.p(t),this.T(o),this._$AH=s}}_$AC(e){let t=un.get(e.strings);return t===void 0&&un.set(e.strings,t=new be(e)),t}k(e){Tt(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,r=0;for(let s of e)r===t.length?t.push(n=new i(this.O(_e()),this.O(_e()),this,this.options)):n=t[r],n._$AI(s),r++;r<t.length&&(this._$AR(n&&n._$AB.nextSibling,r),t.length=r)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=sn(e).nextSibling;sn(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},Q=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,s){this.type=1,this._$AH=u,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=s,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=u}_$AI(e,t=this,n,r){let s=this.strings,o=!1;if(s===void 0)e=W(this,e,t,0),o=!ve(e)||e!==this._$AH&&e!==C,o&&(this._$AH=e);else{let l=e,d,p;for(e=s[0],d=0;d<s.length-1;d++)p=W(this,l[n+d],t,d),p===C&&(p=this._$AH[d]),o||=!ve(p)||p!==this._$AH[d],p===u?e=u:e!==u&&(e+=(p??"")+s[d+1]),this._$AH[d]=p}o&&!r&&this.j(e)}j(e){e===u?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},He=class extends Q{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===u?void 0:e}},Ie=class extends Q{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==u)}},Ue=class extends Q{constructor(e,t,n,r,s){super(e,t,n,r,s),this.type=5}_$AI(e,t=this){if((e=W(this,e,t,0)??u)===C)return;let n=this._$AH,r=e===u&&n!==u||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,s=e!==u&&(n===u||r);r&&this.element.removeEventListener(this.name,this,n),s&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},De=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){W(this,e)}},gn={M:Ct,P:M,A:Et,C:1,L:mn,R:Fe,D:pn,V:W,I:X,H:Q,N:Ie,U:Ue,B:He,F:De},bi=wt.litHtmlPolyfillSupport;bi?.(be,X),(wt.litHtmlVersions??=[]).push("3.3.3");var _n=(i,e,t)=>{let n=t?.renderBefore??e,r=n._$litPart$;if(r===void 0){let s=t?.renderBefore??null;n._$litPart$=r=new X(e.insertBefore(_e(),s),s,void 0,t??{})}return r._$AI(i),r};var St=globalThis,F=class extends O{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=_n(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return C}};F._$litElement$=!0,F.finalized=!0,St.litElementHydrateSupport?.({LitElement:F});var yi=St.litElementPolyfillSupport;yi?.({LitElement:F});(St.litElementVersions??=[]).push("4.2.2");var Rt={unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",cards:{small:{name:"TOPPING Control small",description:"Power, volume, input and output in little space."},dial:{name:"TOPPING Control dial",description:"A large volume dial, with input and output."},medium:{name:"TOPPING Control medium",description:"Volume, input and output, and the PEQ with its curve, high gain and crossfeed."},large:{name:"TOPPING Control large",description:"Everything for listening: a volume dial, inputs, outputs, sound and the buttons A, B, C1 and C2."},wide:{name:"TOPPING Control wide",description:"A control panel for a wide section or a whole page, with the PEQ curve and the input level."},peq:{name:"TOPPING Control PEQ",description:"Extra card: shows and changes the filters of the active PEQ slot."},level:{name:"TOPPING Control input level",description:"Extra card: the level and the spectrum of the input signal, in large."},settings:{name:"TOPPING Control settings",description:"Extra card: the settings of the device in four tabs."},buttons:{name:"TOPPING Control buttons",description:"Extra card: the buttons A, B, C1 and C2 of the remote control."}},settings:"Settings",advanced:"Advanced",offline:"Not connected",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:"Calculated PEQ curve, between {lowest} and {highest}",left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:"{name} theme",peqName:"{name} ({slot})",peqNames:"Names of the PEQ slots",actions:{title:"Buttons of the remote control",scene:"Scene",hint:"A scene takes about five seconds. A press can be refused, because it can recall a louder level.",pressing:"Waiting for the device to run the function of the button.",recalling:"The device is recalling the scene. This takes five seconds or longer. Until then, only mute works.",dacMode:"These buttons cannot be used while the line out mode is DAC.",unknownFunction:"A button cannot be used while its function is unknown."},choices:"Choices on the device",offeredHint:"Only the marked choices are offered on the other cards, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},close:"Close",peqEditor:{open:"Edit filters",channel:"Channel",both:"Left and right",differ:"The left and the right channel differ, so you can change only one of them at a time.",filters:"Filters",preamp:"Preamp",filterName:"Filter {number}",type:"Type",types:{peaking:"Peaking",low_pass:"Low-pass",high_pass:"High-pass",low_shelf:"Low shelf",high_shelf:"High shelf"},frequency:"Frequency",gain:"Gain",boost:"Possible boost: {boost}. Permitted: {maximum}.",refused:"This change is not sent, because its possible boost would be above the permitted {maximum}, or is not known.",invalid:"Enter a number from {lowest} to {highest}.",unknown:"The filters of the active PEQ slot are not known.",outdated:"To change the filters, update TOPPING Control. If you have already done that, restart Home Assistant.",dacMode:"The PEQ cannot be changed while the line out mode is DAC.",failed:"The change was not confirmed. The card shows the values that the device reported last."},inputLevel:{title:"Input level",hint:"The signal before PEQ, mute and volume.",waiting:"Waiting for the device",freshConnection:"The input level needs the persistent connection. You can choose it in the options of TOPPING Control.",noData:"The device is not sending an input level at the moment."},form:{device_id:"Device",name:"Name",input_level:"Show the input level"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING Control entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING Control.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING Control.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:"Control is not supported with the present settings of the device: {detail}"};var $n="TOPPING DX5 II",a=Pt(Rt,void 0),vn=new URL(import.meta.url),$i=3e4,bn="en",At=1/0,yn=0,qt=new Set;function wn(i){return qt.add(i),()=>qt.delete(i)}function ye(i){let e=i&&/^[a-z]+(-[a-z0-9]+)*$/i.test(i)?i:"en";e===bn&&Date.now()<At||(bn=e,At=1/0,wi(e))}async function wi(i){let e=++yn,t,n=!1;if(i!=="en")try{let r=await fetch(new URL(`translations/${i}.json${vn.search}`,vn));r.ok?t=await r.json():n=r.status!==404}catch{n=!0}if(e===yn){At=n?Date.now()+$i:1/0,Object.assign(a,Pt(Rt,t));for(let r of qt)r()}}function Pt(i,e){return Object.fromEntries(Object.entries(i).map(([t,n])=>{let r=Ci(e)&&Object.hasOwn(e,t)?e[t]:void 0;return typeof n!="string"?[t,Pt(n,r)]:[t,Ei(r,n)?r:n]}))}function Ci(i){return typeof i=="object"&&i!==null}function Ei(i,e){return typeof i=="string"&&i.trim()!==""&&xn(i)===xn(e)}function xn(i){return[...new Set(i.match(/\{\w+\}/g))].sort().join()}function k(i,e){return i.replace(/\{(\w+)\}/g,(t,n)=>Object.hasOwn(e,n)?e[n]:t)}function Ti({language:i,number_format:e}){switch(e){case"comma_decimal":return["en-US","en"];case"decimal_comma":return["de","es","it"];case"space_comma":return["fr","sv","cs"];case"quote_decimal":return["de-CH"];case"none":return"en-US";case"system":return;default:return i}}function Cn(i,e){let t=i?.number_format==="none"?{...e,useGrouping:!1}:e;try{return new Intl.NumberFormat(i&&Ti(i),t)}catch{return new Intl.NumberFormat("en-GB",t)}}function T(i,e,t,n,r={}){let s=Cn(n,{...r,minimumFractionDigits:e,maximumFractionDigits:t}),o=i<=0&&s.format(-i)===s.format(0);return s.format(o?0:i).replace("-","−")}function En(i,e){let t=Cn(e,{useGrouping:!0}),n=Array.from({length:10},(h,m)=>t.format(m)),r=t.formatToParts(1234567).find(({type:h})=>h==="group")?.value,s=[...i.trim()].map(h=>n.includes(h)?String(n.indexOf(h)):h).join("").replace(/[\u061c\u200e\u200f]/g,"").replace(/^[−–]/,"-").replace("٫","."),o=h=>h.replace(/[\s\u00a0\u202f]/g," ").replace("’","'"),l=r?o(s).split(o(r)):[],[d="",...p]=l,f=p.at(-1)??"";return/^[-+]?[1-9]\d{0,2}$/.test(d)&&p.slice(0,-1).every(h=>/^\d{3}$/.test(h))&&/^\d{3}([.,]\d+)?$/.test(f)&&(s=l.join("")),/^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s)?Number(s.replace(",","."))+0:void 0}function A(i,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(i)?0:1;return`${T(i,n,n,t)} dB`}var N={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Ve=i=>(...e)=>({_$litDirective$:i,values:e}),ee=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:ki}=gn,Tn=i=>i;var Sn=i=>i.strings===void 0,kn=()=>document.createComment(""),te=(i,e,t)=>{let n=i._$AA.parentNode,r=e===void 0?i._$AB:e._$AA;if(t===void 0){let s=n.insertBefore(kn(),r),o=n.insertBefore(kn(),r);t=new ki(s,o,i,i.options)}else{let s=t._$AB.nextSibling,o=t._$AM,l=o!==i;if(l){let d;t._$AQ?.(i),t._$AM=i,t._$AP!==void 0&&(d=i._$AU)!==o._$AU&&t._$AP(d)}if(s!==r||l){let d=t._$AA;for(;d!==s;){let p=Tn(d).nextSibling;Tn(n).insertBefore(d,r),d=p}}}return t},H=(i,e,t=i)=>(i._$AI(e,t),i),Si={},Be=(i,e=Si)=>i._$AH=e,Rn=i=>i._$AH,Ge=i=>{i._$AR(),i._$AA.remove()};var I=Ve(class extends ee{constructor(i){if(super(i),i.type!==N.PROPERTY&&i.type!==N.ATTRIBUTE&&i.type!==N.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Sn(i))throw Error("`live` bindings can only contain a single expression")}render(i){return i}update(i,[e]){if(e===C||e===u)return e;let t=i.element,n=i.name;if(i.type===N.PROPERTY){if(e===t[n])return C}else if(i.type===N.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return C}else if(i.type===N.ATTRIBUTE&&t.getAttribute(n)===e+"")return C;return Be(i),e}});var Lt="topping_control",An={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",buttonAControl:"button.button_a",buttonBControl:"button.button_b",sceneC1Control:"button.scene_c1",sceneC2Control:"button.scene_c2",buttonAFunction:"select.remote_a_key_function_control",buttonBFunction:"select.remote_b_key_function_control",inputOptionControl:"select.input_option_control",usbModeControl:"select.usb_mode_control",bluetoothAudioControl:"select.audio_bt_enable_control",aptxControl:"switch.aptx_enable_control",spdifControl:"select.spdif_select_control",balanceControl:"number.balance_control",stepControl:"select.step_control",polarityControl:"select.polarity_control",modeControl:"select.mode_control",languageControl:"select.language_control",displayModeControl:"select.display_mode_control",dimTimeoutControl:"select.dim_screen_timeout_control",dimTypeControl:"select.dim_screen_type_control",vuLevelControl:"select.vu_meter_level_control",vuDisplayControl:"select.vu_display_mode_control",powerTriggerControl:"select.power_trigger_control",triggerOutControl:"select.trigger_out_control",volumeMemoryControl:"select.volume_memory_mode_control",peqMemoryControl:"select.peq_memory_mode_control",crossfeedMemoryControl:"select.crossfeed_memory_mode_control",remoteEnableControl:"switch.remote_enable_control",knobControl:"select.multifunction_key_control",knobDoubleControl:"select.multifunction_double_key_control",remoteMuteControl:"select.remote_mute_control",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},ze=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function je(i){let[e,t]=An[i].split(".");return`component.${Lt}.entity.${e}.${t}.name`}function qn(i){return i.endsWith("Control")}var Ri=new Map(Object.entries(An).map(([i,e])=>[e,i]));function Pn(i,e,t){let n={};for(let r of Object.values(i)){if(r?.device_id!==e||r.platform!==Lt)continue;let s=r.entity_id.split(".",1)[0],o=Ri.get(`${s}.${r.translation_key}`);o&&t.includes(o)&&(n[o]??=r.entity_id)}return n}function Ln(i){return Object.values(i).find(e=>e?.platform===Lt&&e.device_id)?.device_id}function y(i){return i&&!["unavailable","unknown",""].includes(i.state)?i:void 0}function x(i){return i?.attributes.pending===!0}var Ai={off:["off","Off"],cPresets:["c_presets","C presets"],sPresets:["s_presets","S presets"],c1:["c1","C1: Small Room"],c2:["c2","C2: Studio"],s1:["s1","S1: Improved"],s2:["s2","S2: bs2b-Default"],s3:["s3","S3: bs2b-ChuMoy"],s4:["s4","S4: bs2b-JanMeier"],low:["low","Low"],high:["high","High"],dac:["dac","DAC"]};function $(i,e){return i!==void 0&&Ai[e].includes(i)}function ne(i,e){return i?.find(t=>$(t,e))}function Ot(i){return i.split(":",1)[0].replace(/^[a-z]_?\d+$/,e=>e.toUpperCase().replace("_","-"))}var Ke=Array.from({length:10},(i,e)=>`EQ${e+1}`),qi={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"};function On(i,e){return i==="input"?qi[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}function We(i){return typeof i=="number"&&Number.isFinite(i)?i:void 0}function ie(i){return i!==void 0&&/^-?\d+(\.\d+)?$/.test(i)?Number(i)+0:void 0}function Mt(i){let e=We(i?.attributes.step);return e!==void 0&&e>0?e:void 0}function Mn(i,e,t){let n=Math.floor((i-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function Qe(i){let e=ie(i?.state),t=We(i?.attributes.min),n=We(i?.attributes.max),r=Mt(i);if(e===void 0||t===void 0||n===void 0||r===void 0)return;let s=We(i?.attributes.effective_maximum_db),o=Mn(Math.min(n,s??e),t,r);return o<t?void 0:{min:t,step:r,ceiling:o,level:e,limited:s!==void 0}}function xe(i,e){let t=Mn(e,i.min,i.step);return Math.max(i.min,Math.min(t,i.ceiling))}function re(i,e,t){let n=xe(i,e+t*i.step);return(n-e)*t>0?n:void 0}var Nn=["powerControl","muteControl","volumeControl","inputControl","outputControl"],Fn={volume:"volumeControl",input_type:"inputControl",output_type:"outputControl",headphone_gain:"gainControl",step:"stepControl",mode:"modeControl",balance:"balanceControl",power_trigger:"powerTriggerControl",trigger_out:"triggerOutControl",remote_mute:"remoteMuteControl",volume_memory_mode:"volumeMemoryControl",peq_memory_mode:"peqMemoryControl",crossfeed_memory_mode:"crossfeedMemoryControl",input_options:"enabledInputs",output_options:"enabledOutputs"};function Pi(i,e){return typeof i=="string"&&Object.hasOwn(Fn,i)&&e?.localize?.(je(Fn[i]))||void 0}function Ye(i,e){let t=y(i("controlState")),n=t?.state;if(t&&n!=="available"){let s=Pi(t.attributes.detail,e);return n==="unsupported_setting"&&s?k(a.unsupportedSetting,{detail:s}):Object.hasOwn(a.controlState,n??"")?a.controlState[n??""]:a.notice.unknownState}if(!t&&!Nn.some(s=>y(i(s))))return a.notice.unreachable;let r=Qe(y(i("volumeControl")));if(i("volumeControl")&&!r){if($(i("outputMode")?.state,"dac"))return a.notice.fixedVolume;if((y(i("muteControl"))??i("mute"))?.state==="on")return a.notice.muted}return Nn.some(s=>i(s)&&!y(i(s)))?(y(i("powerControl"))??i("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:i("volumeControl")&&!r?a.notice.unavailable:r&&!r.limited?a.notice.noLimit:void 0}var Li=100,Ze=class extends F{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=ze;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_gesture;_held;_ignoreSlider=!1;_releaseTimer;_stopTexts;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_control"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){ye(e.locale?.language);let t=Ln(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}defaultName(){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e&&ye(e.locale?.language),e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let r=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&t?.locale?.number_format===e?.locale?.number_format&&t?.formatEntityState===e?.formatEntityState&&(!r||t?.devices[r]===e?.devices[r])&&Object.values(this._ids).every((s,o)=>this._seen[o]===e?.states[s]))return;this._seen=Object.values(this._ids).map(s=>e?.states[s]),this._checkVolume(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._stopTexts=wn(()=>this.requestUpdate()),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._stopTexts?.(),this._forgetVolume(),this._forgetPress()}_findEntities(){let e=this._config?.device_id;this._ids=this._hass&&e?Pn(this._hass.entities,e,this.roles):{},this._seen=[],this._requested={}}_isLive(){return this._staleStates===void 0}_entity(e){if(qn(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}_format(e,t){let n=this._ids[e],r=n===void 0?void 0:this._hass?.states[n];return r&&this._hass?.formatEntityState(r,t)||t}async _call(e,t,n={}){let r=this._ids[e];if(r===void 0||!this._hass)return!1;this._onAction();let s=r.split(".",1)[0];try{return await this._hass.callService(s,t,n,{entity_id:r}),!0}catch(o){return this._ids[e]===r&&this._onRefusal(o,e),!1}finally{this.requestUpdate()}}_onAction(){}_onRefusal(e,t){}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e);if(!$e(n)?.includes(t)||!this._isNew(e,t)){this.requestUpdate();return}await this._sendValue(e,t,"select_option",{option:t})}_isNew(e,t,n=this._entity(e)?.state){return t!==n||t!==(this._requested[e]??n)}async _sendValue(e,t,n,r){let s=this._requested;s[e]=t,await this._call(e,n,r),s[e]===t&&delete s[e]}_selectValue(e,t){let n=ne($e(this._entity(e)),t);n!==void 0&&this._selectOption(e,n)}_volume(){return Qe(y(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._gesture,n=(this._entity("outputControl")??this._entity("output"))?.state,r=n!==this._output;this._output=n,t&&(!e||r||!Oi(t,e.level)||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let s=this._request;if(s&&e?.level!==s.level){let o=e?s.targets.indexOf(e.level):-1;e&&o>=0?(s.level=e.level,s.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){(this._drag||this._gesture)&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),this._forgetDrag(),this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0,this._gesture=void 0}_forgetPress(){this._held=void 0,window.removeEventListener("pointerup",this._liftPointer)}_takeHold(){let e=this._volume();this._ignoreSlider=!1,this._gesture=e&&{level:e.level,range:e,own:[...this._request?.targets??[]]}}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let r=++n.calls;this._gesture?.own.push(t),this.requestUpdate();let s=await this._call("volumeControl","set_value",{value:t});if(!s){let o=this._gesture?.own??[],l=o.indexOf(t);l>=0&&o.splice(l,1)}this._request===n&&(!s||r===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&re(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_pressPointer(e){e.button>0||(clearTimeout(this._releaseTimer),this._held={pointer:e.pointerId},this._drag=void 0,this._takeHold(),window.addEventListener("pointerup",this._liftPointer))}_pressKey(e){this._held&&("pointer"in this._held||e.repeat)||/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)||(clearTimeout(this._releaseTimer),this._held={key:e.key},this._takeHold(),this._ignoreSlider=e.repeat)}_liftPointer=e=>{if(this._held&&"pointer"in this._held&&this._held.pointer===e.pointerId){let{changed:t}=this._held;this._forgetPress(),t&&this._releaseVolume(),this._endGesture()}};_liftKey(e){this._held&&"key"in this._held&&this._held.key===e.key&&(this._held=void 0,this._endGesture())}_leaveSlider(){this._held&&"pointer"in this._held?this._cancelDrag():(this._held=void 0,this._endGesture())}_losePointer(){this._forgetPress(),this._cancelDrag()}_endGesture(){clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>this._forgetDrag(),Li)}_dragVolume(e){let t=e.target,n=this._volume(),r=ie(t.value);if(this._ignoreSlider||!n||r===void 0){this.requestUpdate();return}this._gesture||this._takeHold(),this._drag=this._drag?{...this._drag,value:r}:{value:r,top:Number(t.max),range:n}}_changeSlider(){this._held&&"pointer"in this._held?this._held.changed=!0:this._releaseVolume()}_releaseVolume(){let e=this._drag;this._drag=void 0,this._held||(this._gesture=void 0,this._ignoreSlider=!1),this.requestUpdate();let t=this._volume();if(!e||!t||e.value===e.start)return;let n=this._request?.target??t.level,r=xe(t,e.value);e.value!==n&&r!==n&&this._setVolume(t,r)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:ie(this._entity("volume")?.state),r=n===void 0?a.unknown:A(n,Mt(e),this._hass?.locale),s=Y(this._entity("muteControl")),o=(s??this._entity("mute"))?.state,l=o==="on",d=t!==void 0&&(this._request!==void 0||x(e));return{range:t,shown:n,level:r,mute:s,muteState:o,muted:l,pending:d}}render(){let e=this._hass,t=this._config;if(!e||!t)return u;let n=t.device_id?e.devices[t.device_id]:void 0,r=t.name||this.defaultName()||n?.name_by_user||n?.name||$n;if(Object.keys(this._ids).length===0)return c`<ha-card>
                <div class="content">
                    <h2 class="name">${r}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let s=this._isLive()?this._notice():a.notice.disconnected;return c`<ha-card>
            <div class=${this.contentClass()} @keydown=${Mi}>
                ${this.renderContent(r)}
                <div class="notice" role="status" aria-live="polite">
                    ${s?c`<p>${s}</p>`:u}
                </div>
            </div>
        </ha-card>`}_notice(){return Ye(e=>this._entity(e),this.hass)}_renderRange(e,t,n,r){return c`<input
            type="range"
            aria-label=${a.volume}
            aria-valuetext=${n}
            aria-busy=${r?"true":"false"}
            min=${e.min}
            max=${this._drag?.top??Math.max(e.ceiling,t)}
            step=${e.step}
            .value=${I(String(t))}
            @pointerdown=${this._pressPointer}
            @keydown=${this._pressKey}
            @keyup=${this._liftKey}
            @blur=${this._leaveSlider}
            @input=${this._dragVolume}
            @change=${this._changeSlider}
            @pointercancel=${this._losePointer}
            @touchcancel=${this._losePointer}
        />`}};function Oi(i,e){if(e===i.level)return!0;let t=i.own.indexOf(e);return t<0?!1:(i.level=e,i.own.splice(0,t+1),!0)}function Y(i){return i?.state==="on"||i?.state==="off"?i:void 0}function $e(i){let e=y(i)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===i?.state)?e:void 0}function Mi(i){i.repeat&&i.target.localName==="button"&&i.preventDefault()}function Hn(i){let e=i.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(i.key)||i.key.length===1&&i.key!==" "&&!i.ctrlKey&&!i.metaKey)||Ni(e))){i.preventDefault();try{e.showPicker()}catch{}}}function Ni(i){try{return i.matches(":open")}catch{return!1}}var se=[{name:"C1",value:"c1",kind:"cPresets",role:"crossfeedCControl"},{name:"C2",value:"c2",kind:"cPresets",role:"crossfeedCControl"},{name:"S1",value:"s1",kind:"sPresets",role:"crossfeedSControl"},{name:"S2",value:"s2",kind:"sPresets",role:"crossfeedSControl"},{name:"S3",value:"s3",kind:"sPresets",role:"crossfeedSControl"},{name:"S4",value:"s4",kind:"sPresets",role:"crossfeedSControl"}];var Fi=["peaking","low_pass","high_pass","low_shelf","high_shelf"];function we(i){if(typeof i!="object"||i===null)return;let{preamp:e,filters:t}=i,{enabled:n,gain:r}=e??{};if(typeof n!="boolean"||!Array.isArray(t)||n&&!q(r))return;let s={gain:n?r:0,filters:[]};for(let o of t){if(o?.enabled===!1)continue;let{enabled:l,type:d,gain:p,frequency:f,q:h}=o??{};if(l!==!0||!Je(d)||!q(p)||!q(f)||!q(h)||f<=0||h<=0)return;s.filters.push({type:d,gain:p,frequency:f,q:h})}return s}function Je(i){return Fi.includes(i)}function q(i){return typeof i=="number"&&Number.isFinite(i)}function Nt(i,e){return i.filters.reduce((t,n)=>t+Hi(n,e),i.gain)}function Hi({type:i,gain:e,frequency:t,q:n},r){let s=r/t,o=s*s;if(i==="low_pass"||i==="high_pass")return 20*Math.log10((i==="low_pass"?1:o)/Math.hypot(1-o,s/n));let l=10**(e/40),d,p;if(i==="peaking")d=[1-o,s*l/n],p=[1-o,s/(l*n)];else{let h=Math.sqrt(l)/n*s,m=[l-o,h],g=[1-l*o,h];[d,p]=i==="low_shelf"?[m,g]:[g,m]}let f=Math.hypot(...d)/Math.hypot(...p);return 20*Math.log10(f*(i==="peaking"?1:l))}function In(i,e){return Array.from({length:e},(t,n)=>Nt(i,20*(2e4/20)**(n/(e-1))))}function Un(i,e){return JSON.stringify(i)===JSON.stringify(e)}var U=240,P=84,Ii=6,Dn=121,Ui=24,Di=[[20,20,""],[100,100,""],[1e3,1,"k"],[1e4,10,"k"]],Vi=[[20,20,""],[50,50,""],[100,100,""],[200,200,""],[500,500,""],[1e3,1,"k"],[2e3,2,"k"],[5e3,5,"k"],[1e4,10,"k"],[2e4,20,"k"]];function oe(i){return Math.min(1,Math.max(0,Math.log10(i/20)/3))}function Xe({channels:i,off:e,locale:t,tall:n,marks:r}){let s=i.map(_=>In(_,Dn)),o=s.flat(),l=Math.max(...o),d=Math.min(...o),p=n||r!==void 0,f=p?6:3,h=Math.max(6,Math.ceil(Math.max(l,Math.min(-d,Ui))/f)*f),m=_=>Math.min(P,Math.max(0,P/2-_/h*(P/2-Ii))),g=_=>A(_,void 0,t),b=_=>T(_,0,0,t),v=_=>`${_>0?"+":""}${b(_)}`,S=_=>_.map((he,J)=>`${J?"L":"M"}${(J/(Dn-1)*U).toFixed(1)} ${m(he).toFixed(1)}`).join(""),G=S(s[0]),Pe=p?Vi:Di,_t=p?[h/2,0,-h/2]:[0],pe=r?.find(_=>_.chosen);return c`<figure class="curve ${p?"large":""} ${n?"tall":""} ${e?"dimmed":""}">
        <div class="plot">
            <svg
                viewBox="0 0 ${U} ${P}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${e?`${a.curve}: ${a.off}`:k(a.curveOf,{highest:g(l),lowest:g(d)})}
            >
                ${Pe.slice(1).map(([_])=>R`<line class="grid" x1=${oe(_)*U} x2=${oe(_)*U} y1="0" y2=${P}></line>`)}
                ${_t.map(_=>R`<line class="grid" x1="0" x2=${U} y1=${m(_)} y2=${m(_)}></line>`)}
                ${pe?R`<line class="chosen" x1=${oe(pe.frequency)*U} x2=${oe(pe.frequency)*U} y1="0" y2=${P}></line>`:u}
                <path class="area" d="${G}L${U} ${P/2}L0 ${P/2}Z"></path>
                ${s[1]?R`<path class="line second" d=${S(s[1])}></path>`:u}
                <path class="line" d=${G}></path>
            </svg>
            ${p?[h,h/2,0,-h/2,-h].map((_,he,{length:J})=>c`<span class="scale at" style="--y: ${m(_)/P}" aria-hidden="true"
                              >${v(_)}${he===J-1?" dB":""}</span
                          >`):u}
            ${r?.map(_=>c`<span
                        class="mark ${_.chosen?"chosen":""}"
                        style="--x: ${oe(_.frequency)}; --y: ${m(_.level)/P}"
                        aria-hidden="true"
                        @click=${_.choose}
                        ><span>${_.name}</span></span
                    >`)}
        </div>
        ${p?u:c`<span class="scale top" aria-hidden="true">+${b(h)}</span>
                  <span class="scale bottom" aria-hidden="true">${b(-h)} dB</span>`}
        <figcaption aria-hidden="true">
            ${Pe.map(([_,he,J])=>c`<span style="--at: ${oe(_)}">${b(he)}${J}</span>`)}
        </figcaption>
    </figure>`}function Ce(i){return typeof i=="object"&&i!==null?i:void 0}function et(i){return q(i)?i:void 0}function Vn(i){return typeof i=="boolean"?i:void 0}function Bn(i){let e=Ce(i),t=e?.filters;if(!e||!Array.isArray(t)||t.length===0||t.length>10)return;let n=Ce(e.preamp);return[{enabled:Vn(n?.enabled),gain:et(n?.gain)},...t.map(r=>{let s=Ce(r),o=s?.type;return{enabled:Vn(s?.enabled),type:Je(o)?o:void 0,frequency:et(s?.frequency),gain:et(s?.gain),q:et(s?.q)}})]}function Gn(i){let e=i?.slot,t=Bn(i?.left),n=Bn(i?.right);return typeof e=="string"&&t&&n&&t.length===n.length?{slot:e,left:t,right:n}:void 0}function Ft(i){let{min:e,max:t,step:n}=Ce(i)??{};return q(e)&&q(t)&&q(n)&&e<t&&n>0?{min:e,max:t,step:n}:void 0}function zn(i){let e=Ce(i),t=Ft(e?.gain),n=Ft(e?.frequency),r=Ft(e?.q),s=e?.types,o=e?.maximum_boost;if(!(!t||!n||!r||!Array.isArray(s)||!q(o))&&!(n.min<=0||r.min<=0))return{gain:t,frequency:n,q:r,types:s.filter(Je),maximumBoost:o}}function It(i){return i.type!=="low_pass"&&i.type!=="high_pass"}function Bi(i,e){let t={...i,...e};return(e.type!==void 0&&e.type!==i.type&&e.gain===void 0||!It(t))&&(t.gain=0),t}function Ee(i,{slot:e,channel:t,number:n,changes:r}){if(e!==i.slot)return i;let s=o=>o.map((l,d)=>d===n?Bi(l,r):l);return{slot:i.slot,left:t==="right"?i.left:s(i.left),right:t==="left"?i.right:s(i.right)}}function Ut(i,e){let t=(n,r)=>n===r||n!==void 0&&r!==void 0&&Math.abs(n-r)<1e-6;return i?.enabled===e?.enabled&&i?.type===e?.type&&t(i?.frequency,e?.frequency)&&t(i?.gain,e?.gain)&&t(i?.q,e?.q)}function nt({left:i,right:e}){return i.every((t,n)=>Ut(t,e[n]))}function tt([i,...e]){if(i?.enabled===void 0||i.gain===void 0)return;let t=i.enabled||i.gain>0?i.gain:0;for(let{enabled:n,type:r,gain:s,q:o}of e){if(n===!1)continue;if(n===void 0||!r||s===void 0||o===void 0||o<=0)return;let l=r==="peaking"?0:Math.max(0,20*Math.log10(Math.SQRT2*o));t+=Math.max(0,s)+l}return Math.max(0,t)}function jn({left:i,right:e}){let t=[tt(i),tt(e)];return t.includes(void 0)?void 0:Math.max(...t)}function Dt(i,e,t){return["left","right"].every(n=>{let r=tt(i[n]),s=tt(e[n]);return s!==void 0&&(Math.round(s*10)/10<=t||r!==void 0&&s<=r+1e-9)})}function Vt([i,...e]){return we({preamp:i,filters:e})}function Ht({min:i,max:e,step:t},n){let r=i+Math.round((n-i)/t)*t;return Math.round(Math.min(e,Math.max(i,r))*1e6)/1e6+0}function Bt(i){return i!=="gain"}function Gt(i,{min:e,max:t},n){let r=Math.min(t,Math.max(e,n));return Bt(i)?Math.log(r/e)/Math.log(t/e):(r-e)/(t-e)}function zt(i,e,t){let{min:n,max:r}=e;return Ht(e,Bt(i)?n*(r/n)**t:n+t*(r-n))}function Kn(i,e,t,n){let r=Ht(e,Bt(i)?t*1.01**n:t+n*e.step);return Math.abs(r-t)<e.step*.99?Ht(e,t+Math.sign(n)*e.step):r}var Gi=100,it=1e3,Wn={peaking:"PK",low_pass:"LP",high_pass:"HP",low_shelf:"LS",high_shelf:"HS"},Qn={frequency:"Hz",gain:"dB",q:""},rt=class{_channel;_number=1;_hold;_press;_pending=[];_message;_aim;_timer;_host;constructor(e){this._host=e}reset(){this._drop(),this._aim&&(this._aim.over=!0),this._channel=void 0,this._number=1,this._pending=[],this._message=void 0}letGo(){clearTimeout(this._timer),this._hold&&(this._hold.over=!0),this._host.requestUpdate()}_losePointer(){this._forgetPress(),this.letGo()}_forgetPress(){window.removeEventListener("pointerup",this._liftPointer),this._press=void 0}_drop(){let e=this._hold;e&&(this._press?.hold===e||e.typing&&!e.invalid)?this._lose(e):this._hold=void 0,this._host.requestUpdate()}_lose(e){e.over=!0,e.value=void 0,delete e.draft,delete e.invalid}get busy(){return this._pending.length>0}get _attributes(){return Ki(this._host.entity("peqBoost"))?.attributes}get _reported(){return Gn(this._attributes)}get _limits(){return zn(this._attributes?.limits)}_requested(){let e=this._reported;return e&&this._pending.reduce(Ee,e)}_shown(){let e=this._requested(),t=this._hold;return e&&t&&!t.over&&t.value!==void 0?Ee(e,this._edit(e,{[t.field]:t.value})):e}_edit(e,t){return{slot:e.slot,channel:this._chosenChannel(e),number:this._number,changes:t}}_chosenChannel(e){let t=this._attributes?.channels==="separate";return this._channel??=t?"left":"both",this._channel==="both"&&!nt(e)&&(this._channel="left"),this._channel}reason(){let{isLive:e,entity:t,has:n}=this._host;return e()?(n("controlState")?t("controlState")?.state==="available":t("power")?.state==="on")?$(t("outputMode")?.state,"dac")?a.peqEditor.dacMode:this._attributes&&!this._limits?a.peqEditor.outdated:this._reported?void 0:a.peqEditor.unknown:Ye(t,this._host.hass())??a.notice.unavailable:a.notice.disconnected}check(){let{_hold:e,_aim:t}=this;t&&!t.over&&!this._isCurrent(t)&&(t.over=!0),e&&!e.over&&!this._isCurrent(e)&&(this._lose(e),this._host.requestUpdate())}_isCurrent(e){let t=this._reported;return this.reason()===void 0&&!!t&&this._isExpected(e,t)}_isExpected(e,t){if(e.base.slot!==t.slot||e.limits!==JSON.stringify(this._limits))return!1;let{channel:n}=e;if(this._chosenChannel(t)!==n)return!1;let r=e.base;for(let s=0;;s++){if((n==="right"||this._isSame(r.left,t.left))&&(n==="left"||this._isSame(r.right,t.right)))return e.base=t,e.own.splice(0,s),!0;let o=e.own[s];if(!o)return!1;r=Ee(r,o)}}_isSame(e,t){return Ut(e[this._number],t[this._number])}_take(e,t={}){clearTimeout(this._timer);let n=this._takeNow();if(!n){this._hold=void 0;return}return this._message=void 0,this._hold={...n,field:e,typing:!1,...t},this._hold}_takeNow(){let e=this._reported;if(!(!e||this.reason()!==void 0))return{channel:this._chosenChannel(e),base:e,limits:JSON.stringify(this._limits),own:[...this._pending],over:!1}}async _send(e){let t=this._requested(),n=this._limits,r=this._host.hass(),s=this._host.entity("peqBoost")?.entity_id;if(this._message=void 0,this._host.requestUpdate(),!t||!n||!r||s===void 0||this.reason()!==void 0)return;let o=this._edit(t,e),l=Ee(t,o);if(this._isSame(t.left,l.left)&&this._isSame(t.right,l.right))return;if(!Dt(t,l,n.maximumBoost)){this._message=this._refusal(n);return}let d=this._pending;d.push(o),this._hold?.own.push(o),this._aim?.own.push(o);let{slot:p,channel:f,number:h}=o;try{await r.callService("topping_control",h===0?"set_peq_preamp":"set_peq_filter",{slot:p,channel:f,...h>0&&{filter:h},...e},{entity_id:s})}catch(m){this._pending===d&&(this._message=Kt(m)??a.peqEditor.failed),jt(this._hold?.own,o),jt(this._aim?.own,o)}finally{jt(d,o),this._host.requestUpdate()}}_refusal(e){return k(a.peqEditor.refused,{maximum:this._db(e.maximumBoost)})}_db(e){return A(e,void 0,this._host.hass()?.locale)}_format(e,t){let n=this._limits?.[e].step??.1,r=(String(n).split(".")[1]??"").length,s=this._host.hass()?.locale;return T(t,r,Math.max(r,3),s,{useGrouping:!1})}_withUnit(e,t){let n=Qn[e];return`${this._format(e,t)}${n&&` ${n}`}`}_invalid(e){let t=this._limits?.[e];return t&&k(a.peqEditor.invalid,{lowest:this._withUnit(e,t.min),highest:this._withUnit(e,t.max)})}_pressPointer(e,t){if(t.button>0)return;this._message=void 0,this._hold?.typing&&this._confirm(this._hold.field);let n=this._hold?.invalid?this._invalid(this._hold.field):this._message,r=this._take(e);this._press={pointer:t.pointerId,hold:r,changed:!1},this._message=n,window.addEventListener("pointerup",this._liftPointer)}_liftPointer=e=>{let t=this._press;if(t?.pointer!==e.pointerId)return;this._forgetPress();let{hold:n,changed:r}=t;if(n&&n===this._hold){if(r){this._releaseSlider(n.field);return}this._timer=setTimeout(()=>this._forget(n),Gi)}};_forget(e){this._hold===e&&(this._hold=void 0,this._host.requestUpdate())}_moveSlider(e,t){if(this.check(),this._press&&this._press.hold!==this._hold){this._host.requestUpdate();return}let n=this._limits?.[e],r=this._hold??this._take(e),s=this._requestedFilter()?.[e];if(this._host.requestUpdate(),!r||r.over||r.field!==e||!n||s===void 0)return;let o=Number(t.target.value);r.value=o===Yn(e,n,s)?s:zt(e,n,o/it)}_releaseSlider(e){this.check();let t=this._hold;if(!t||t.typing){this._host.requestUpdate();return}if(this._press){this._press.changed||=this._press.hold===t&&t.field===e;return}let n=t.over?void 0:t.value;clearTimeout(this._timer),this._hold=void 0,this._host.requestUpdate(),n!==void 0&&t.field===e&&this._send({[e]:n})}_pressKey(e,t){let n={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10,Home:-1/0,End:1/0}[t.key];if(n===void 0||t.ctrlKey||t.metaKey||t.altKey)return;t.preventDefault(),this.check();let r=this._hold;if(this._press||t.repeat&&(!r||r.over))return;let o=r&&!r.over&&r.key!==void 0&&r.field===e?r:this._take(e),l=this._limits?.[e],d=o?.value??this._requestedFilter()?.[e];!o||!l||d===void 0||(o.key=t.key,o.value=Number.isFinite(n)?Kn(e,l,d,n):n>0?l.max:l.min,this._host.requestUpdate())}_liftKey(e,t){this._hold?.key===t.key&&!this._press&&this._releaseSlider(e)}_leaveSlider(e){let t=this._hold;t?.field===e&&!t.typing&&(this.letGo(),t.key!==void 0&&(this._hold=void 0))}_type(e,t){this.check();let n=this._hold,r=n?.typing&&n.field===e?n:this._take(e,{typing:!0});r&&!r.over&&(r.draft=t.target.value,delete r.invalid,this._message=void 0),this._host.requestUpdate()}_pressInNumber(e,t){t.key==="Enter"&&!t.isComposing&&t.keyCode!==229?this._confirm(e):t.key==="Escape"&&(this._hold=void 0,this._host.requestUpdate())}_leaveNumber(e,t){let n=this._hold;n?.typing&&n.field===e&&document.hasFocus()&&!document.hidden&&queueMicrotask(()=>{let r=t.isConnected&&t.closest("dialog")?.open!==!1;n.over?this._forget(n):this._hold===n&&r&&this._confirm(e)})}_confirm(e){this.check();let t=this._hold,n=this._limits?.[e];if(!t||t.over||t.draft===void 0||t.field!==e||!n){this._forget(t);return}let r=En(t.draft,this._host.hass()?.locale),s=n.step>=1&&Math.abs(r??0)<1e3&&/[.,]\d{3}$/.test(t.draft.trim());if(r===void 0||r<n.min||r>n.max||s){t.invalid=!0,this._host.requestUpdate();return}this._hold=void 0,this._send({[e]:ji(e,n,r)})}_chooseFilter(e){e!==this._number&&(this._drop(),this._aim=void 0,this._message=void 0,this._number=e)}_chooseChannel(e){this._drop(),this._aim=void 0,this._message=void 0,this._channel=e}_takeAim=e=>{let t=e.currentTarget,n=e.type==="keydown"&&!!this._aim&&t.querySelector("select")!==null;(zi(t)??n)||(this._aim=this._takeNow())};_sendChoice(e){this.check();let t=this._aim;this._aim=void 0,t?.over?this._host.requestUpdate():this._send(e)}_filterOf(e){return e&&e[this._chosenChannel(e)==="right"?"right":"left"][this._number]}_requestedFilter(){return this._filterOf(this._requested())}_isPending(e,t){return this._pending.some(({slot:n,channel:r,number:s,changes:o})=>n===t.slot&&s===this._number&&(r==="both"||this._channel==="both"||r===this._channel)&&(e in o||e==="gain"&&"type"in o))}render(e=!0){this.check();let t=this._shown(),n=this._limits,r=this.reason();return c`<div class="editor">
            ${t?this._renderCurve(t):u}
            ${t&&n?c`${this._renderChannels(t)} ${this._renderFilters(t)}
                  ${this._renderFilter(t,n,r===void 0)}
                  ${this._renderBoost(t,n)}`:u}
            ${this.renderStatus(r!==void 0&&(e||!this._isNotice(r))?r:void 0)}
        </div>`}_isNotice(e){return![a.peqEditor.dacMode,a.peqEditor.outdated,a.peqEditor.unknown].includes(e)}renderStatus(e){let t=e??this._message??(this.busy?a.unconfirmed:void 0);return c`<div class="editor-status" role="status" aria-live="polite">
            ${t?c`<p>${t}</p>`:u}
        </div>`}_renderCurve(e){let t=this._chosenChannel(e)==="right",[n,r]=t?[e.right,e.left]:[e.left,e.right],[s,o]=[Vt(n),Vt(r)];if(!s||!o)return u;let l=n.flatMap((d,p)=>p>0&&d.frequency!==void 0&&(d.enabled||p===this._number)?[{name:String(p),frequency:d.frequency,level:Nt(s,d.frequency),chosen:p===this._number,choose:()=>this._chooseFilter(p)}]:[]);return Xe({channels:nt(e)?[s]:[s,o],off:this._host.entity("peqControl")?.state==="off",locale:this._host.hass()?.locale,marks:l})}_renderChannels(e){let t=this._chosenChannel(e),n=nt(e),r=[["both","L+R",a.peqEditor.both],["left","L",a.left],["right","R",a.right]];return c`<div class="group channel">
            <div class="label" aria-hidden="true">${a.peqEditor.channel}</div>
            <div
                class="segments"
                style="--columns: 3"
                role="group"
                aria-label=${a.peqEditor.channel}
            >
                ${r.map(([s,o,l])=>c`<button
                            type="button"
                            class=${s}
                            aria-label="${o}: ${l}"
                            title=${l}
                            aria-pressed=${s===t?"true":"false"}
                            ?disabled=${s==="both"&&!n}
                            @click=${()=>this._chooseChannel(s)}
                        >
                            ${o}
                        </button>`)}
            </div>
            ${n?u:c`<p class="subtitle">${a.peqEditor.differ}</p>`}
        </div>`}_nameOf(e){return e===0?a.peqEditor.preamp:k(a.peqEditor.filterName,{number:this._format("frequency",e)})}_renderFilters(e){let t=e[this._chosenChannel(e)==="right"?"right":"left"],n=this._host.hass()?.locale;return c`<div class="group">
            <div class="label" aria-hidden="true">${a.peqEditor.filters}</div>
            <div class="filters" role="group" aria-label=${a.peqEditor.filters}>
                ${t.map((r,s)=>{let{type:o,enabled:l}=r,d=[this._nameOf(s),s===0?"":o?a.peqEditor.types[o]:a.unknown,l===void 0?a.unknown:l?a.on:a.off].filter(Boolean);return c`<button
                        type="button"
                        class="${s===0?"preamp":""} ${l?"":"is-off"}"
                        aria-label=${d.join(", ")}
                        aria-pressed=${s===this._number?"true":"false"}
                        @click=${()=>this._chooseFilter(s)}
                    >
                        ${s===0?c`<span>${a.peqEditor.preamp}</span>`:c`<span>${T(s,0,0,n)}</span>
                                  <small>${o?Wn[o]:"?"}</small>`}
                    </button>`})}
            </div>
        </div>`}_renderFilter(e,t,n){let r=this._filterOf(e);if(!r)return u;let s=this._nameOf(this._number),o=this._isPending("enabled",e),l=r.enabled,d=this._number===0?["gain"]:It(r)?["frequency","gain","q"]:["frequency","q"];return c`<div class="panel stacked filter" role="group" aria-label=${s}>
            <div class="field-head">
                <span class="filter-name">${s}</span>
                <button
                    type="button"
                    role="switch"
                    class="switch filter-switch"
                    aria-label=${s}
                    title=${o?a.unconfirmed:s}
                    aria-checked=${l?"true":"false"}
                    aria-busy=${o?"true":"false"}
                    ?disabled=${!n||l===void 0}
                    @pointerdown=${this._takeAim}
                    @keydown=${this._takeAim}
                    @click=${()=>this._sendChoice({enabled:!l})}
                >
                    <span class="knob"></span>
                </button>
            </div>
            ${this._number>0?this._renderType(r,e,t,n):u}
            ${d.map(p=>this._renderValue(p,r[p],e,t,n))}
        </div>`}_renderType(e,t,n,r){let{type:s}=e,o=s&&!n.types.includes(s)?[...n.types,s]:n.types;return c`<div
            class="value"
            @focusin=${this._takeAim}
            @pointerdown=${this._takeAim}
            @keydown=${this._takeAim}
        >
            <span class="panel-label" aria-hidden="true">${a.peqEditor.type}</span>
            ${this._host.renderList("filterType",a.peqEditor.type,o.map(l=>[l,`${Wn[l]} – ${a.peqEditor.types[l]}`]),s,r,this._isPending("type",t),l=>{n.types.includes(l)&&this._sendChoice({type:l})})}
        </div>`}_renderValue(e,t,n,r,s){let o=r[e],l=this._hold?.field===e&&!this._hold.over?this._hold:void 0,d=e==="q"?"Q":a.peqEditor[e],p=Qn[e],f=this._isPending(e,n)?"true":"false",h=!s||t===void 0,m=l?.draft??(t===void 0?"":this._format(e,t)),g=t===void 0?a.unknown:this._withUnit(e,t),b=t===void 0?0:Yn(e,o,t);return c`<div class="value ${e}">
                <span class="panel-label" aria-hidden="true">${d}</span>
                <span class="number">
                    <input
                        type="text"
                        inputmode=${o.min<0?"text":"decimal"}
                        autocomplete="off"
                        spellcheck="false"
                        dir="ltr"
                        class="exact"
                        aria-label=${p?`${d} (${p})`:d}
                        aria-invalid=${l?.invalid?"true":"false"}
                        aria-busy=${f}
                        title=${f==="true"?a.unconfirmed:u}
                        .value=${I(m)}
                        ?disabled=${h}
                        @input=${v=>this._type(e,v)}
                        @keydown=${v=>this._pressInNumber(e,v)}
                        @blur=${v=>this._leaveNumber(e,v.target)}
                    />
                    <span class="unit" aria-hidden="true">${p}</span>
                </span>
                <input
                    type="range"
                    class="track"
                    style="--share: ${b/it}"
                    aria-label=${d}
                    aria-valuetext=${g}
                    aria-busy=${f}
                    min="0"
                    max=${it}
                    step="1"
                    .value=${I(String(b))}
                    ?disabled=${h}
                    @pointerdown=${v=>this._pressPointer(e,v)}
                    @keydown=${v=>this._pressKey(e,v)}
                    @keyup=${v=>this._liftKey(e,v)}
                    @blur=${()=>this._leaveSlider(e)}
                    @input=${v=>this._moveSlider(e,v)}
                    @change=${()=>this._releaseSlider(e)}
                    @pointercancel=${this._losePointer.bind(this)}
                    @touchcancel=${this._losePointer.bind(this)}
                />
            </div>
            ${l?.invalid?c`<p class="subtitle invalid" role="alert">
                      ${this._invalid(e)}
                  </p>`:u}`}_renderBoost(e,t){let n=jn(e),r=this._requested(),s=this._hold?.value!==void 0&&!this._hold.over&&r!==void 0&&!Dt(r,e,t.maximumBoost);return c`<div class="boost ${s?"refused":""}">
            <p class="subtitle">
                ${k(a.peqEditor.boost,{boost:n===void 0?a.unknown:this._db(n),maximum:this._db(t.maximumBoost)})}
            </p>
            <div aria-live="polite">
                ${s?c`<p class="refusal">${this._refusal(t)}</p>`:u}
            </div>
        </div>`}};function zi(i){try{return i.querySelector("select:open")!==null}catch{return}}function Yn(i,e,t){return Math.round(Gt(i,e,t)*it)}function ji(i,e,t){return zt(i,e,Gt(i,e,t))}function jt(i,e){let t=i?.indexOf(e)??-1;t>=0&&i?.splice(t,1)}function Ki(i){return i?.state==="unknown"?i:y(i)}function Kt(i){let e=typeof i=="object"&&i!==null?i.message:void 0;return typeof e=="string"&&e.trim()?e:void 0}var Zn=bt`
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
    .volume {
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

    /* Alone in its row, so there is room for a second line. */
    .name.title {
        overflow-wrap: anywhere;
        white-space: normal;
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

    :is(button, select, input, .slider):focus-visible {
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

    /* The selected choice of a group. What is only switched on is tinted instead. */
    :is(.pills, .segments, .tiles) button[aria-pressed="true"] {
        background: var(--accent);
        color: var(--on-accent);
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
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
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

    /* The settings card */

    /* As wide as their names, and in two rows where these are long. */
    .tabs {
        display: flex;
        flex-wrap: wrap;
    }

    .tabs button {
        flex: 1 1 auto;
        padding: 0 8px;
        white-space: nowrap;
    }

    .tabs button[aria-selected="true"] {
        background: var(--accent);
        color: var(--on-accent);
    }

    [role="tabpanel"] {
        display: flex;
        flex-direction: column;
        gap: 14px;
        border-radius: 14px;
    }

    [role="tabpanel"]:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 4px;
    }

    [role="tabpanel"] p {
        margin: 0;
    }

    [role="tabpanel"] > .choice-group {
        padding: 0;
    }

    .setting {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        align-items: center;
        gap: 4px 12px;
        min-height: 38px;
    }

    .setting .switch {
        justify-self: end;
    }

    .setting .panel-label {
        overflow-wrap: anywhere;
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

    /* The level card */

    .large.input-level .meters {
        gap: 8px;
    }

    .large .meter-row .meter > div {
        height: 14px;
    }

    .spectrum {
        display: grid;
        grid-template-columns: 26px minmax(0, 1fr);
        gap: 4px 8px;
        margin-top: 10px;
    }

    .spectrum .bands {
        gap: clamp(2px, 0.5cqi, 6px);
        height: clamp(180px, 34cqi, 300px);
    }

    .spectrum .band-names {
        grid-column: 2;
    }

    .levels {
        position: relative;
        color: var(--text-secondary);
        font-size: 10px;
        line-height: 14px;
    }

    .levels span {
        position: absolute;
        inset-block-start: calc(100% * var(--y));
        right: 0;
        translate: 0 calc(-100% * var(--y));
        white-space: nowrap;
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
        position: absolute;
        /* The drawing is the same in every writing direction. */
        left: calc(100% * var(--x));
        top: calc(100% * var(--y));
        width: 20%;
        aspect-ratio: 1;
        border-radius: 50%;
        translate: -50% -50%;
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

    /* The buttons of the remote control */

    .keys {
        display: grid;
        /* One row, or two by two on a narrow card, but never three and one. */
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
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

    /* Panels of the large card */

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

    /* The enabled choices */

    .choice-group {
        padding: 8px 12px;
    }

    .choice-group:last-child {
        padding-bottom: 14px;
    }

    [role="tabpanel"] .pills button {
        height: 32px;
        box-shadow: inset 0 0 0 1px var(--line);
        background: transparent;
    }

    [role="tabpanel"] .pills button[aria-pressed="true"] {
        background: color-mix(in srgb, var(--accent) 22%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
        color: var(--text);
    }

    .off [role="tabpanel"] .pills button[aria-pressed="true"] {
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

    /* The wide card: one, two or three columns */

    .areas,
    .area {
        display: flex;
        flex-direction: column;
        gap: 16px;
        min-width: 0;
    }

    .area.sound {
        gap: 12px;
    }

    .area .field {
        justify-content: flex-start;
    }

    .area .chips {
        margin-top: 0;
    }

    /* The bars take the height that the other columns leave. */
    .side :is(.input-level, .meters) {
        display: flex;
        flex: 1;
        flex-direction: column;
    }

    .side .bands {
        flex: 1 0 64px;
    }

    .curve.tall {
        display: flex;
        flex: 1;
        flex-direction: column;
    }

    .curve.tall .plot {
        flex: 1;
        min-height: 170px;
    }

    .curve.tall svg {
        position: absolute;
        height: 100%;
    }

    @container (min-width: 600px) {
        .areas {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
            gap: 20px;
        }

        .side {
            display: grid;
            grid-column: 1 / -1;
            grid-template-columns: subgrid;
            gap: inherit;
        }

        .side > :only-child,
        .areas > .area:first-child:nth-last-child(2) {
            grid-column: 1 / -1;
        }
    }

    @container (min-width: 960px) {
        .areas {
            grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.5fr) minmax(0, 1.1fr);
            gap: 28px;
        }

        .areas > .area:first-child:nth-last-child(2) {
            grid-column: 1 / 3;
        }

        .side {
            display: flex;
            grid-column: 3;
        }
    }

    /* Narrow cards */

    @container (max-width: 400px) {
        .setting:not(:has(.switch)) {
            grid-template-columns: minmax(0, 1fr);
        }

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
        .keys {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            grid-auto-flow: row;
        }

        .readout .level {
            font-size: 26px;
        }

        .readout .words {
            font-size: 16px;
            line-height: 20px;
        }

        .band-names span:is(:nth-child(2), :nth-last-child(2)) {
            display: none;
        }
    }

    @container (max-width: 300px) {
        .tabs button {
            flex-basis: 40%;
        }

        .panels.three {
            grid-template-columns: minmax(0, 1fr);
        }
    }
`;var E=[...ze,"samplingRate","enabledInputs","enabledOutputs"],Jn=[{role:"buttonAControl",name:"A",functionRole:"buttonAFunction"},{role:"buttonBControl",name:"B",functionRole:"buttonBFunction"},{role:"sceneC1Control",name:"C1"},{role:"sceneC2Control",name:"C2"}],ae=Jn.flatMap(i=>"functionRole"in i?[i.role,i.functionRole]:[i.role]),w=class extends Ze{static styles=Zn;roles=E;_crossfeedKind="cPresets";_wantedCrossfeed;_running;_wantedChoices={};_findEntities(){super._findEntities(),this._wantedChoices={}}setConfig(e){let t=this._config?.device_id;super.setConfig(e),e.device_id!==t&&(this._running=void 0)}_has(e){return this._ids[e]!==void 0}get _power(){return(Y(this._entity("powerControl"))??y(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return y(this._entity(e))?.state}_enabled(e){return L(this._entity(e),"enabled")}_offered(e,t,n){let r=this._enabled(t);return r?e.filter(s=>r.includes(Ot(s))||s===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=ie(this._value("samplingRate")),n=this._value("input")===void 0?"inputControl":"input",r=this._value(n);return[r===void 0?void 0:this._format(n,r),t===void 0?void 0:`${T(t,0,2,this.hass?.locale)} kHz`].filter(Boolean).join(" · ")||a.on}_renderHeader(e){return c`<div class="header">
            <div class="badge" aria-hidden="true"><ha-icon icon="mdi:audio-video"></ha-icon></div>
            <div class="titles">
                <h2 class="name">${e}</h2>
                <div class="status"><span class="dot" aria-hidden="true"></span>${this._stream()}</div>
            </div>
            ${this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}
        </div>`}_renderTitle(e){return c`<h2 class="name title">${e}</h2>`}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high",n=e==="on"||e==="off"?a.mute:a.muteUnknown;return this._renderRoundButton("muteControl",e,n,t)}_renderRoundButton(e,t,n,r){if(!this._has(e))return u;let s=Y(this._entity(e));return c`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${x(s)?a.unconfirmed:n}
            aria-pressed=${t==="on"?"true":t==="off"?"false":u}
            aria-busy=${x(s)?"true":"false"}
            ?disabled=${!s}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${r} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{pending:e,mute:t}=this._volumeView(),n=e||x(t);return c`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${n?"true":"false"}
            title=${n?a.unconfirmed:u}
            >${this._levelText()}</span
        >`}_levelText(){let{level:e,muted:t}=this._volumeView();return t?c`${a.muted} <span class="muted-level">${e}</span>`:this._muteUnknown?c`${e} <span class="muted-level">${a.muteUnknown}</span>`:e}get _muteUnknown(){let{muteState:e}=this._volumeView();return this._power==="on"&&e!==void 0&&!/^(on|off)$/.test(e)}_renderBar(){let{range:e,shown:t,level:n,pending:r}=this._volumeView();return c`<div
            class="bar ${e?"":"fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${r?"true":"false"}
        >
            ${this._renderLevel()}
            ${e&&t!==void 0?c`<div class="fill" aria-hidden="true"><span>${this._levelText()}</span></div>
                      ${this._renderRange(e,t,n,r)}`:u}
        </div>`}_renderSteps(){return c`<div class="steps">
            ${this._renderStep(-1)} ${this._renderMuteButton()} ${this._renderStep(1)}
        </div>`}_renderStep(e){if(!this._has("volumeControl"))return u;let{range:t,shown:n}=this._volumeView(),r=e>0?"plus":"minus",s=e>0?a.volumeUp:a.volumeDown,o=t&&n!==void 0&&re(t,n,e)!==void 0;return c`<button
            type="button"
            class="round ${r}"
            aria-label=${s}
            title=${s}
            ?disabled=${!t}
            aria-disabled=${o?"false":"true"}
            @click=${()=>this._stepVolume(e)}
        >
            <ha-icon icon="mdi:${r}" aria-hidden="true"></ha-icon>
        </button>`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_route(e){let t=`${e}Control`,n=this._entity(t),r=$e(n),s=r?n?.state:this._value(e)??n?.state,o=s!==void 0&&!["unavailable","unknown"].includes(s),l=r??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??[],d=o&&!l.includes(s)?[...l,s]:l;return{role:t,control:n,shown:d,active:s,usable:r!==void 0}}_routes(e){let{role:t,control:n,shown:r,active:s,usable:o}=this._route(e);return r.map(l=>({label:this._format(t,l),icon:On(e,l),active:l===s,pending:l===s&&x(n),usable:o,choose:()=>{this._selectOption(t,l)}}))}_renderRouteLists(){let e=(t,n)=>c`<div class="group ${t}">
                <div class="label" aria-hidden="true">${n}</div>
                ${this._renderRouteList(t,n)}
            </div>`;return c`<div class="routes">
            ${e("input",a.input)} ${e("output",a.output)}
        </div>`}_renderRouteList(e,t){let{role:n,control:r,shown:s,active:o,usable:l}=this._route(e);return this._renderList(e,t,s.map(d=>[d,this._format(n,d)]),o,l,x(r),d=>{this._selectOption(n,d)})}_optionChoices(e){let t=this._entity(e);return($e(t)??[]).map(n=>({label:this._format(e,n),active:n===t?.state,pending:n===t?.state&&x(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,r=""){let s=n.length>4?Math.ceil(n.length/2):n.length||1;return c`<div
            class="${e} ${r} ${s>3?"tight":""}"
            style="--columns: ${s}"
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
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let s=(o,l)=>({label:l,active:!1,pending:x(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[s("turn_off",a.off),s("turn_on",a.on)],`small ${e}`)}let r=Y(n);return Te(e,t,r?.state==="on",r,()=>this._toggle(e))}_renderList(e,t,n,r,s,o,l){let d=n.some(([p])=>p===r);return c`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:u}
            ?disabled=${!s}
            @keydown=${Hn}
            @change=${p=>{l(p.currentTarget.value),this.requestUpdate()}}
        >
            ${d?u:c`<option value="" disabled .selected=${I(!0)}>
                      ${s?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([p,f])=>c`<option value=${p} .selected=${I(p===r)}>
                        ${f}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,r=s=>this._format(e,s)){let s=this._entity(e),o=L(s,"options"),l=s!==void 0&&s.state!=="unavailable"&&o!==void 0,d=y(s)?.state,p=l?this._offered(o,n,d):[];return this._renderList(e,t,p.map(f=>[f,r(f)]),d,l,x(s),f=>{d===void 0&&o?.includes(f)?this._call(e,"select_option",{option:f}):this._selectOption(e,f)})}_renderPeqList(e){return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",t=>this._slotName(t))}_slotName(e){let t=this._config?.peq_names?.[e]?.trim()||this._profileName(e);return t?k(a.peqName,{name:t,slot:e}):this._format("peqSlotControl",e)}_profileName(e){let t=this._entity("peqBoost")?.attributes.names,n=typeof t=="object"&&t!==null&&Object.hasOwn(t,e)?t[e]:void 0;return typeof n=="string"?n.trim():void 0}_renderProfile(){let e=this._has("peqSlotControl"),t=this._has("peqControl");return e||t?c`<div class="field">
                  <div class="field-head">
                      <span>${e?a.peqProfile:a.peq}</span>
                      ${t?this._renderSwitch("peqControl",a.peq):u}
                  </div>
                  ${e?this._renderPeqList(a.peqProfile):u}
              </div>`:u}_renderChips(){let e=[this._renderGainChip(),this._renderCrossfeedChip()];return e.some(t=>t!==u)?c`<div class="chips">${e}</div>`:u}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,$(e??this._value("gain"),"high"),e!==void 0,x(this._entity("gainControl")),()=>this._toggleGain()):u}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&!$(e,"off"),e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):u}_renderChip(e,t,n,r,s,o,l){return c`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${r?"true":"false"}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:u}
            ?disabled=${!s}
            @click=${l}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(e=!1){let t=this._entity("peqBoost")?.attributes,n=we(t?.left),r=we(t?.right);if(!n||!r)return u;let s=this._entity("peqControl")?.state==="off",l=s?[{gain:0,filters:[]}]:Un(n,r)?[n]:[n,r];return Xe({channels:l,off:s,tall:e,locale:this.hass?.locale})}levelByDefault=!0;_levelSource(){let e=this.hass?.connection,t=this._ids.input,n=this._entity("input")?.state;return e&&t&&this._isLive()&&(this._config?.input_level??this.levelByDefault)?{connection:e,entityId:t,isAvailable:n!==void 0&&n!=="unavailable",locale:this.hass?.locale}:void 0}_createEditor(){return new rt({hass:()=>this.hass,isLive:()=>this._isLive(),entity:e=>this._entity(e),has:e=>this._has(e),requestUpdate:()=>this.requestUpdate(),renderList:(...e)=>this._renderList(...e)})}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");if($(e,"off"))return"Off";let t=se.filter(({kind:n})=>$(e,n));return this._crossfeedKind=t[0]?.kind??this._crossfeedKind,t.find(({role:n,value:r})=>$(this._value(n),r))?.name}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>x(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=this._entity("crossfeedTypeControl"),r=y(n)!==void 0,s=ne(L(n,"options"),"off"),o=s===void 0?[]:[["Off",this._format("crossfeedTypeControl",s)]];for(let{name:l,role:d,value:p}of se){let f=this._presetOption(d,p);f!==void 0&&(!t||t.includes(l)||l===e)&&o.push([l,this._format(d,f)])}return this._renderList("crossfeed",a.crossfeed,r?o:[],e,r,this._crossfeedPending,l=>{this._chooseCrossfeed(l)})}_presetOption(e,t){return ne(Xn(this._entity(e),"options"),t)}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=y(this._entity("crossfeedTypeControl")),r=se.find(h=>h.name===e),s=ne(L(n,"options"),r?.kind??"off");if(e===t||s===void 0||!r&&e!=="Off")return;let o=this._wantedCrossfeed!==void 0,l=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let d=!0;(n?.state!==s||o)&&(d=await this._call("crossfeedTypeControl","select_option",{option:s}));let p=this._wantedCrossfeed===e&&this._ids===l&&this._isLive(),f=r&&this._presetOption(r.role,r.value);d&&r&&f!==void 0&&p&&await this._call(r.role,"select_option",{option:f}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=se.filter(({name:n})=>e?.includes(n)).map(({kind:n})=>n);return t.includes(this._crossfeedKind)?this._crossfeedKind:t[0]??this._crossfeedKind}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,this._selectValue("crossfeedTypeControl",$(e,"off")?this._kind():"off")}_renderActions(e=!0){let t=Jn.filter(({role:n})=>this._has(n));return t.length===0?u:c`<div class="group actions">
                  ${e?c`<div class="label" aria-hidden="true">${a.actions.title}</div>`:u}
                  <div class="keys" role="group" aria-label=${a.actions.title}>
                      ${t.map(n=>this._renderAction(n))}
                  </div>
                  <p class="subtitle" id="actions-note" aria-live="polite">
                      ${this._actionsNote(t)}
                  </p>
              </div>`}_renderAction(e){let t=this._running?.action===e;return c`<button
            type="button"
            class="key ${e.role}"
            aria-describedby="actions-note"
            aria-busy=${t?"true":"false"}
            aria-disabled=${this._running&&!t?"true":"false"}
            ?disabled=${!Qt(this._entity(e.role))}
            @click=${()=>{this._press(e)}}
        >
            <span class="key-name">${e.name}</span>
            <span class="key-label">${this._actionLabel(e)}</span>
        </button>`}_actionLabel(e){if(!("functionRole"in e))return a.actions.scene;let t=this._value(e.functionRole);return t===void 0?u:this._format(e.functionRole,t)}_actionsNote(e){if(this._running)return"functionRole"in this._running.action?a.actions.pressing:a.actions.recalling;if(this._value("controlState")==="available"){if($(this._entity("outputMode")?.state,"dac"))return a.actions.dacMode;let t=e.filter(({role:n})=>!Qt(this._entity(n)));if(t.length>0&&t.every(n=>"functionRole"in n))return a.actions.unknownFunction}return a.actions.hint}async _press(e){if(this._running||!Qt(this._entity(e.role)))return;let t=this._running={action:e};this.requestUpdate(),await this._call(e.role,"press"),this._running===t&&(this._running=void 0),this.requestUpdate()}_toggleGain(){this._selectValue("gainControl",$(this._value("gainControl"),"high")?"low":"high")}_renderChoiceGroup(e,t=a.choiceGroups[e]){let n=this._isLive()?this._entity(e):void 0,r=this._wantedChoices[e]??L(n,"enabled"),s=L(n,"choices")??[],o=r!==void 0&&this._choicesUsable,l=this._present(e),d=s.map(p=>{let f=r?.includes(p)??!1,h=f&&p===l;return{label:p,active:f,pending:this._wantedChoices[e]!==void 0,usable:o&&!h,...h?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,p,!f)}}});return c`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("pills",t,d)}
        </div>`}get _choicesUsable(){return!this._has("controlState")||this._value("controlState")==="available"}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let r=this._crossfeed();return se.some(s=>s.name===r)?r:void 0}let n=this._value(t[e]);return n===void 0?void 0:Ot(n)}async _setChoice(e,t,n){let r=this._isLive()?this._entity(e):void 0,s=this._wantedChoices[e]??L(r,"enabled"),o=L(r,"choices"),l=this._ids[e],d=!n&&t===this._present(e);if(!s||!o||l===void 0||d||!this._choicesUsable)return;let p=this._wantedChoices,f=o.filter(h=>h===t?n:s.includes(h));p[e]=f,this._onAction(),this.requestUpdate();try{await this.hass?.callService("topping_control","set_enabled_choices",{choices:f},{entity_id:l})}catch(h){this._ids[e]===l&&this._onRefusal(h,e)}p[e]===f&&delete p[e],this.requestUpdate()}};function Qt(i){return i!==void 0&&i.state!=="unavailable"}function Te(i,e,t,n,r,s=x(n)){return c`<button
        type="button"
        role="switch"
        class="switch ${i}"
        aria-label=${e}
        title=${s?a.unconfirmed:e}
        aria-checked=${t?"true":"false"}
        aria-busy=${s?"true":"false"}
        ?disabled=${!n}
        @click=${r}
    >
        <span class="knob"></span>
    </button>`}function L(i,e){return i?.state==="unavailable"?void 0:Xn(i,e)}function Xn(i,e){let t=i?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function D({peq_names:i}){if(i!==void 0){if(typeof i!="object"||i===null||Array.isArray(i))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(i)){if(!Ke.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function st({input_level:i}){if(i!==void 0&&typeof i!="boolean")throw new Error("The card option input_level must be true or false")}function ot(i,e){let[t,n,...r]=i.schema;return{...i,schema:[t,n,{name:"input_level",default:e,selector:{boolean:{}}},...r].filter(o=>o!==void 0)}}function V(i){return{schema:[...i.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:Ke.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>Ke.includes(e.name)?e.name:i.computeLabel(e)}}var at=class extends w{roles=[...E.filter(e=>!/^(volume|mute|input|output(Control)?$|enabled)/.test(e)),...ae];getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}defaultName(){return a.actions.title}renderContent(e){return c`${this._renderTitle(e)} ${this._renderActions(!1)}`}};var ke=240,ei=ke/2,Se=92,Ae=135,Re=270,ti=46,le=class extends w{_turn;disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_renderDial(){let{range:e,shown:t,level:n,muted:r,pending:s,mute:o}=this._volumeView(),l=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),d=this._share(),[p,f]=qe(Ae+d*Re,Se),h=s||x(o),m=R`
            ${Array.from({length:ti},(b,v)=>{let S=v/(ti-1),[G,Pe]=qe(Ae+S*Re,108),[_t,pe]=qe(Ae+S*Re,v%5?112:116),_=e!==void 0&&S<=d;return R`<line class=${_?"tick lit":"tick"}
                    x1=${G} y1=${Pe} x2=${_t} y2=${pe}></line>`})}
            <path class="arc" d=${ni}></path>
            ${d>0?R`<path class="arc value" d=${ni} pathLength="100"
                      stroke-dasharray="${d*100} 200"></path>`:u}
            ${e?R`<circle class="handle" cx=${p} cy=${f} r="11"></circle>`:u}`,g=c`<svg viewBox="0 0 ${ke} ${ke}" aria-hidden="true">${m}</svg>
            ${e?c`<div
                      class="grip"
                      style="--x: ${p/ke}; --y: ${f/ke}"
                      @pointerdown=${this._startTurn}
                  ></div>`:u}`;return c`<div class="dial ${e?"":"fixed"}" role="group" aria-label=${a.volume}>
            ${e&&t!==void 0?c`<div
                      class="slider"
                      role="slider"
                      tabindex="0"
                      aria-label=${a.volume}
                      aria-valuemin=${e.min}
                      aria-valuemax=${l}
                      aria-valuenow=${t}
                      aria-valuetext=${n}
                      aria-busy=${s?"true":"false"}
                      @keydown=${this._turnByKey}
                      @keyup=${this._releaseTurnKey}
                      @blur=${this._leaveDial}
                  >
                      ${g}
                  </div>`:g}
            <div class="readout">
                <div
                    class="level ${r||t===void 0?"words":""}"
                    aria-live=${this._drag?"off":"polite"}
                    aria-busy=${h?"true":"false"}
                    title=${h?a.unconfirmed:u}
                >
                    ${r?a.muted:n}
                </div>
                <div class="caption">
                    ${r?c`<span class="muted-level">${n}</span>`:this._muteUnknown?c`<span class="muted-level">${a.muteUnknown}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),r=this._angleOf(e);if(this._turn||!t||n===void 0||r===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let s=Math.max(t.ceiling,n),o=s>t.min?(n-t.min)/(s-t.min):0;this._turn={pointer:e.pointerId,angle:r,position:o},this._takeHold(),this._drag={value:n,top:s,range:t,start:this._drag?.start??n},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let r=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||r===void 0)return;let s=(r-t.angle+540)%360-180;if(Math.abs(s)>90)return;t.angle=r,t.position+=s/Re;let{range:o,top:l}=n,d=Math.min(1,Math.max(0,t.position)),p=xe(o,o.min+d*(l-o.min)+o.step/2);this._drag={...n,value:p}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),r=e.clientY-(t.top+t.height/2);return Math.hypot(n,r)<t.width*.12?void 0:Math.atan2(r,n)*180/Math.PI}_turnByKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:r}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||r===void 0))return;if(!this._drag){if(e.repeat)return;this._takeHold()}let s=t>0?1:-1,o=r;for(let f=0;f<Math.abs(t);f++)o=re(n,o,s)??o;let l=this._drag?.range??n,d=this._drag?.top??Math.max(n.ceiling,r),p=this._drag?.start??r;this._drag={value:o,top:d,range:l,start:p}}_releaseTurnKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}};function qe(i,e){let t=i*Math.PI/180,n=r=>Math.round(r*100)/100;return[n(ei+e*Math.cos(t)),n(ei+e*Math.sin(t))]}var ni=(()=>{let[i,e]=qe(Ae,Se),[t,n]=qe(Ae+Re,Se);return`M${i} ${e}A${Se} ${Se} 0 1 1 ${t} ${n}`})();var lt=class extends le{getCardSize(){return 9}getGridOptions(){return{columns:12,min_columns:6}}renderContent(e){return c`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderRouteLists()}`}};var de=class extends le{_editor=this._createEditor();_editing=!1;_findEntities(){let e=this._ids.peqBoost;super._findEntities(),this._ids.peqBoost!==e&&(this._editor.reset(),this._dialog?.close())}disconnectedCallback(){super.disconnectedCallback(),this._closed()}get _dialog(){return this.shadowRoot?.querySelector("dialog")}async _openEditor(){this._editing=!0,this.requestUpdate(),await this.updateComplete;let e=this._dialog;e?.isConnected&&!e.open&&e.showModal()}_closed(){this._editing=!1,this._editor.letGo()}_renderEditorButton(){return c`<div class="panel stacked edit-peq">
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
        </dialog>`}};var dt=class extends de{roles=[...E,...ae,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];static getConfigForm(){return V(super.getConfigForm())}checkConfig(e){D(e)}getCardSize(){return 22}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return c`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderTiles("input",a.input)} ${this._renderTiles("output",a.output)}
            ${this._renderSound()} ${this._renderActions()}
            ${this._has("peqBoost")?this._renderEditor():u}`}_renderTiles(e,t){return c`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("tiles",t,this._routes(e))}
        </div>`}_renderSound(){let e=this._value("crossfeedTypeControl"),t=this._value("gainControl"),n=[this._has("peqControl")?c`<div class="panel peq-panel">
                      <span class="panel-label">${a.peq}</span>
                      ${this._renderSwitch("peqControl",a.peq)}
                  </div>`:u,this._has("peqSlotControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.preset}</span>
                      ${this._renderPeqList(a.preset)}
                  </div>`:u].filter(s=>s!==u),r=[this._has("gainControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${$(t,"high")?"high":""}`)}
                  </div>`:u,this._has("crossfeedTypeControl")?c`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${Te("crossfeed",a.crossfeed,e!==void 0&&!$(e,"off"),e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:u,this._has("filterControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:u].filter(s=>s!==u);return n.length+r.length===0&&!this._has("peqBoost")?u:c`<div class="group sound">
                  <div class="label">${a.sound}</div>
                  ${n.length?c`<div class="panels two">${n}</div>`:u}
                  ${this._has("peqBoost")?this._renderEditorButton():u}
                  ${r.length?c`<div class="panels three">${r}</div>`:u}
              </div>`}};var ct=class extends w{roles=[...E,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return V(super.getConfigForm())}checkConfig(e){D(e)}getCardSize(){return 11}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return c`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderSegments("input",a.input)}
            ${this._renderSegments("output",a.output)} ${this._renderTuning()}`}_renderSegments(e,t){return c`<div class="group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("segments",t,this._routes(e))}
        </div>`}_renderTuning(){let e=this._renderProfile(),t=this._renderCurve(),n=this._renderChips();return e===u&&t===u&&n===u?u:c`<div class="group tuning">
            <div class="label">${a.tuning}</div>
            ${e!==u||t!==u?c`<div class="peq">${e} ${t}</div>`:u}
            ${n}
        </div>`}};var Z=-60,Wi=30,Qi=500,ii=new WeakMap;async function Yi(i,e,t){let n=ii.get(i)??new Map;ii.set(i,n);let r=n.get(e),s=r??Zi(i,e,n);s.listeners.add(t);let o=()=>{s.listeners.delete(t),s.listeners.size===0&&n.get(e)===s&&s.close()};try{await s.opened}catch(l){throw o(),l}return r&&s.last!==void 0&&s.listeners.has(t)&&t.receive(s.last),o}function Zi(i,e,t){let n=()=>{r.close(),[...r.listeners].forEach(s=>s.restart())},r={listeners:new Set,last:void 0,opened:i.subscribeMessage(s=>{r.last=s,r.listeners.forEach(o=>o.receive(s))},{type:"topping_control/subscribe_input_level",entity_id:e},{resubscribe:!1}),close:()=>{i.removeEventListener("ready",n),t.delete(e),r.opened.then(s=>s()).catch(()=>{})}};return i.addEventListener("ready",n),t.set(e,r),r}var B=class{_host;_source;_observer;_inView=!1;_running;_failed;_state;_reason;_frame;_frequencies=[];_request;_timer;_drawnAt=-1/0;constructor(e,t){this._host=e,this._source=t,e.addController(this)}hostConnected(){this._observer=new IntersectionObserver(e=>{this._inView=e.at(-1)?.isIntersecting??!1,this._follow()}),this._observer.observe(this._host),document.addEventListener("visibilitychange",this._follow)}hostDisconnected(){this._observer?.disconnect(),this._inView=!1,document.removeEventListener("visibilitychange",this._follow),this._stop()}hostUpdated(){this._follow(),this._draw()}_follow=()=>{let e=this._host.isConnected&&this._inView&&!document.hidden?this._source():void 0;if(!e){this._stop(),this._source()||(this._failed=void 0);return}ri(this._running,e)||ri(this._failed,e)&&this._failed?.isAvailable===e.isAvailable||(this._stop(),this._start(e))};async _start({connection:e,entityId:t,isAvailable:n}){let r={connection:e,entityId:t};this._running=r;try{let s=await Yi(e,t,{receive:o=>{this._running===r&&this._receive(o)},restart:()=>{this._running===r&&(this._stop(),this._host.requestUpdate())}});this._running===r?this._unsubscribe=s:s()}catch{this._running===r&&(this._running=void 0,this._failed={...r,isAvailable:n},this._state=this._reason=void 0,this._host.requestUpdate())}}_unsubscribe;_stop(){this._running&&(this._running=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._frame=void 0,clearTimeout(this._timer),this._timer=void 0,this._request!==void 0&&(cancelAnimationFrame(this._request),this._request=void 0),this._state!==void 0&&this._show("waiting",void 0))}_receive(e){let{state:t,reason:n,...r}=e??{},s=t==="running"?Xi(r):void 0;typeof t!="string"||t==="running"&&!s||(this._frame=s,s&&s.frequencies.join()!==this._frequencies.join()&&(this._frequencies=s.frequencies,this._host.requestUpdate()),this._show(t,typeof n=="string"?n:void 0),this._schedule())}_show(e,t){(e!==this._state||t!==this._reason)&&(this._state=e,this._reason=t,this._host.requestUpdate())}_schedule(){if(this._request!==void 0||this._timer!==void 0)return;let t=window.matchMedia("(prefers-reduced-motion: reduce)").matches?this._drawnAt+Qi-performance.now():0;t>0?this._timer=setTimeout(()=>{this._timer=void 0,this._requestFrame()},t):this._requestFrame()}_requestFrame(){this._request=requestAnimationFrame(()=>{this._request=void 0,this._drawnAt=performance.now(),this._draw()})}_draw(){let e=this._host.shadowRoot?.querySelector(".input-level");if(!e)return;let t=this._frame,n=this._source()?.locale,r=[t?.left,t?.right,...t?.bands??[]];e.querySelectorAll(".meter").forEach((s,o)=>{let l=r[o]??Z;s.style.setProperty("--level",String((l-Z)/-Z))}),e.querySelectorAll(".meter-value").forEach((s,o)=>{let l=r[o];s.textContent=l===void 0?"":`${l<=Z?"≤ ":""}${A(l,1,n)}`})}render(e){return!this._source()||this._state===void 0?u:c`<div class="group input-level ${this._isRunning?"":"idle"}">
            <div class="label">${a.inputLevel.title}</div>
            ${this._renderWords(e)}
            <div class="meters" aria-hidden="true">
                ${this._renderSides()} ${this._renderBands()} ${this._renderNames()}
            </div>
        </div>`}renderLarge(){return c`<div class="input-level large ${this._isRunning?"":"idle"}">
            ${this._renderWords()}
            <div class="meters" aria-hidden="true">
                ${this._renderSides()}
                <div class="spectrum">
                    <div class="levels">
                        ${[0,-20,-40,Z].map(e=>c`<span style="--y: ${e/Z}"
                                    >${T(e,0,0,this._source()?.locale)}</span
                                >`)}
                    </div>
                    ${this._renderBands()} ${this._renderNames()}
                </div>
            </div>
        </div>`}get _isRunning(){return this._state==="running"}_renderWords(e){let t=this._isRunning?void 0:this._explain();return c`<p class="subtitle">${a.inputLevel.hint}</p>
            ${t===void 0||t===e?u:c`<p class="meter-state" role="status">${t}</p>`}`}_renderSides(){return["L","R"].map(e=>c`<div class="meter-row">
                <span>${e}</span>
                <div class="meter"><div></div></div>
                <span class="meter-value"></span>
            </div>`)}_renderBands(){let e=this._source()?.locale,t=this._frequencies.length?this._frequencies:Array.from({length:Wi});return c`<div class="bands">
            ${t.map(n=>c`<div
                        class="meter"
                        title=${n===void 0?u:`${T(n,0,0,e)} Hz`}
                    >
                        <div></div>
                    </div>`)}
        </div>`}_renderNames(){let e=this._frequencies.length-1;return c`<div class="band-names">
            ${this._frequencies.map((t,n)=>n%6===0||n===e?c`<span style="--at: ${n/e}"
                          >${Ji(t,this._source()?.locale)}</span
                      >`:u)}
        </div>`}_explain(){if(this._state===void 0&&(!this._source()||this._failed))return a.unavailable;if(this._state===void 0||this._state==="waiting")return a.inputLevel.waiting;switch(this._reason){case"fresh_connection":return a.inputLevel.freshConnection;case"no_data":return a.inputLevel.noData;case"standby":case"no_connection":return a.controlState[this._reason]??a.unavailable;default:return a.unavailable}}};function ri(i,e){return i?.connection===e.connection&&i.entityId===e.entityId}function Ji(i,e){return i<1e3?T(i,0,0,e):`${T(i/1e3,0,i<1e4?1:0,e)}k`}function Xi({left:i,right:e,bands:t,frequencies:n}){if(!(!ut(i)||!ut(e)||!Array.isArray(t)||!Array.isArray(n))&&!(t.length!==n.length||t.length<2||t.length>64)&&!(!t.every(ut)||!n.every(r=>ut(r)&&r>0)))return{left:Yt(i),right:Yt(e),bands:t.map(Yt),frequencies:n}}function ut(i){return typeof i=="number"&&Number.isFinite(i)}function Yt(i){return Math.min(0,Math.max(Z,i))}var pt=class extends w{roles=[...E.filter(e=>!/^(volume|mute|output(Control)?$|enabled)/.test(e)),"peqControl","peqSlotControl","peqBoost","enabledPeqSlots"];levelByDefault=!1;_editor=this._createEditor();_level=new B(this,()=>this._levelSource());static getConfigForm(){return ot(V(super.getConfigForm()),!1)}checkConfig(e){D(e),st(e)}getCardSize(){return 20}getGridOptions(){return{columns:12,min_columns:9}}_findEntities(){let e=this._ids.peqBoost;super._findEntities(),this._ids.peqBoost!==e&&this._editor.reset()}disconnectedCallback(){super.disconnectedCallback(),this._editor.letGo()}defaultName(){return a.peq}renderContent(e){return c`${this._renderTitle(e)} ${this._renderProfile()}
            ${this._editor.render(!1)} ${this._level.render(this._notice())}`}};var si=(i,e,t)=>{let n=new Map;for(let r=e;r<=t;r++)n.set(i[r],r);return n},oi=Ve(class extends ee{constructor(i){if(super(i),i.type!==N.CHILD)throw Error("repeat() can only be used in text expressions")}dt(i,e,t){let n;t===void 0?t=e:e!==void 0&&(n=e);let r=[],s=[],o=0;for(let l of i)r[o]=n?n(l,o):o,s[o]=t(l,o),o++;return{values:s,keys:r}}render(i,e,t){return this.dt(i,e,t).values}update(i,[e,t,n]){let r=Rn(i),{values:s,keys:o}=this.dt(e,t,n);if(!Array.isArray(r))return this.ut=o,s;let l=this.ut??=[],d=[],p,f,h=0,m=r.length-1,g=0,b=s.length-1;for(;h<=m&&g<=b;)if(r[h]===null)h++;else if(r[m]===null)m--;else if(l[h]===o[g])d[g]=H(r[h],s[g]),h++,g++;else if(l[m]===o[b])d[b]=H(r[m],s[b]),m--,b--;else if(l[h]===o[b])d[b]=H(r[h],s[b]),te(i,d[b+1],r[h]),h++,b--;else if(l[m]===o[g])d[g]=H(r[m],s[g]),te(i,r[h],r[m]),m--,g++;else if(p===void 0&&(p=si(o,g,b),f=si(l,h,m)),p.has(l[h]))if(p.has(l[m])){let v=f.get(o[g]),S=v!==void 0?r[v]:null;if(S===null){let G=te(i,r[h]);H(G,s[g]),d[g]=G}else d[g]=H(S,s[g]),te(i,r[h],S),r[v]=null;g++}else Ge(r[m]),m--;else Ge(r[h]),h++;for(;g<=b;){let v=te(i,d[b+1]);H(v,s[g]),d[g++]=v}for(;h<=m;){let v=r[h++];v!==null&&Ge(v)}return this.ut=o,Be(i,d),C}});var ce={input:["inputOptionControl","enabledInputs","usbModeControl","bluetoothAudioControl","aptxControl","spdifControl"],output:["enabledOutputs","filterControl","gainControl","balanceControl","stepControl","polarityControl","modeControl"],display:["languageControl","themeControl","displayModeControl","brightnessControl","dimTimeoutControl","dimTypeControl","vuLevelControl","vuDisplayControl"],advanced:["powerTriggerControl","triggerOutControl","volumeMemoryControl","peqMemoryControl","crossfeedMemoryControl","remoteEnableControl","knobControl","knobDoubleControl","remoteMuteControl","buttonAFunction","buttonBFunction","enabledFilters","enabledPeqSlots","enabledCrossfeed"]},ue=Object.keys(ce),er=200;function ai(i){return ue.some(e=>e===i)}var ht=class extends w{roles=[...E.filter(e=>!/^(volume|mute|(input|output)Control$)/.test(e)),...ue.flatMap(e=>ce[e]).filter(e=>!E.includes(e)),"peqSlotControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl"];_tab;_refusal;checkConfig(e){if(e.tab!==void 0&&!ai(e.tab))throw new Error(`The card option tab must be one of: ${ue.join(", ")}`)}setConfig(e){let t=this._config;super.setConfig(e),(t?.tab!==e.tab||t?.device_id!==e.device_id)&&(this._tab=void 0,this._refusal=void 0)}getCardSize(){return 10}getGridOptions(){return{columns:12,min_columns:9}}_onAction(){this._refusal=void 0}_onRefusal(e,t){this._refusal={role:t,message:Kt(e)??a.peqEditor.failed},this.requestUpdate()}defaultName(){return a.settings}renderContent(e){let t=ue.filter(o=>ce[o].some(l=>this._has(l))),n=this._config?.tab,r=this._tab??(ai(n)?n:void 0),s=t.find(o=>o===r)??t[0];return c`${this._renderTitle(e)}
        ${s===void 0?u:c`<div
                      class="segments tabs"
                      role="tablist"
                      aria-label=${e}
                      @keydown=${o=>this._pressTab(o,t,s)}
                  >
                      ${t.map(o=>c`<button
                                  type="button"
                                  role="tab"
                                  id="tab-${o}"
                                  title=${a[o]}
                                  aria-controls="panel"
                                  aria-selected=${o===s?"true":"false"}
                                  tabindex=${o===s?0:-1}
                                  @click=${()=>this._openTab(o)}
                              >
                                  ${a[o]}
                              </button>`)}
                  </div>
                  <div role="tabpanel" id="panel" aria-labelledby="tab-${s}">
                      ${this._renderTab(s)}
                  </div>`}`}_notice(){let e=super._notice(),t=ue.some(n=>ce[n].some(r=>!Zt(r)&&y(this._setting(r))));return e===a.notice.unreachable&&t?void 0:e}_refusalIn(e){let t=this._refusal,n=t&&ue.find(s=>ce[s].includes(t.role));if(!t||(n??e)!==e)return;let r=y(this._setting(t.role));if(r&&!x(r)&&(t.state??=r.state,t.state!==r.state)){this._refusal=void 0;return}return`${this._nameOf(t.role)}: ${t.message}`}_openTab(e){this._tab=e,this.requestUpdate()}_pressTab(e,t,n){let r=e.currentTarget,s=getComputedStyle(r).direction==="rtl"?-1:1,o=t.indexOf(n),l={ArrowRight:o+s,ArrowLeft:o-s,Home:0,End:t.length-1}[e.key];if(l===void 0||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();let d=t[(l+t.length)%t.length];this._openTab(d),r.querySelector(`#tab-${d}`)?.focus()}_renderTab(e){let t=ce[e].filter(o=>this._has(o)),n=t.some(o=>!y(this._setting(o))),r=this._isLive()&&n&&!this._notice()?a.notice.unavailable:void 0,s=[this._refusalIn(e),r].filter(o=>o!==void 0);return c`${oi(t,o=>o,o=>Zt(o)?this._renderChoiceGroup(o,this._nameOf(o)):this._renderSetting(o))}
            ${t.some(Zt)?c`<p class="subtitle">${a.offeredHint}</p>`:u}
            <div class="editor-status" role="status" aria-live="polite">
                ${s.map(o=>c`<p>${o}</p>`)}
            </div>`}_setting(e){return this._isLive()?this._entity(e):void 0}_nameOf(e){let{hass:t}=this,n=t?.entities[this._ids[e]??""]?.name??void 0,r=li(t?.locale?.language)===li(t?.config?.language),s=t?.localize?.(je(e))||void 0;return(r?n??s:s??n)??e}_renderSetting(e){let t=this._nameOf(e);return c`<div class="setting ${e}">
            <span class="panel-label" aria-hidden="true">${t}</span>
            ${this._renderControl(e,t)}
        </div>`}_renderControl(e,t){let n=this._setting(e),r=y(n)?.state;if(e==="aptxControl"||e==="remoteEnableControl"){let l=Y(n);return Te(e,t,r==="on",l,()=>this._toggle(e))}if(e==="balanceControl")return this._renderBalance(t);if(e==="gainControl"){let l=this._isLive()?this._optionChoices(e):[];return this._renderChoices("segments",t,l,`gain ${$(r,"high")?"high":""}`)}let s=L(n,"options"),o=s&&e==="filterControl"?this._offered(s,"enabledFilters",r):s;return this._renderList(e,t,(o??[]).map(l=>[l,this._format(e,l)]),r,r!==void 0&&o!==void 0,x(n),l=>{this._setting(e)&&this._selectOption(e,l)})}_renderBalance(e){let t=y(this._setting("balanceControl")),{min:n,max:r,step:s}=t?.attributes??{},o=[];if(typeof n=="number"&&typeof r=="number"&&typeof s=="number"){let d=Math.round((r-n)/s);for(let p=0;d<=er&&p<=d;p++)o.push(Math.round((n+p*s)*1e3)/1e3)}let l=t&&Number(t.state);return this._renderList("balanceControl",e,o.map(d=>[String(d),`${d>0?"+":""}${A(d,s,this.hass?.locale)}`]),l===void 0?void 0:String(l),t!==void 0&&o.length>0,x(t),d=>{let p=y(this._setting("balanceControl"));if(p&&this._isNew("balanceControl",d,String(Number(p.state)))){let f=Number(d);this._sendValue("balanceControl",d,"set_value",{value:f})}})}};function li(i){return i==="en-GB"?"en":i}function Zt(i){return Object.hasOwn(a.choiceGroups,i)}var ft=class extends w{getCardSize(){return 5}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return c`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRouteLists()}`}};var mt=class extends w{roles=["input","power"];_level=new B(this,()=>this._levelSource());getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:6}}defaultName(){return a.inputLevel.title}_notice(){}renderContent(e){return c`${this._renderTitle(e)} ${this._level.renderLarge()}`}};var gt=class extends de{roles=[...E,...ae,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];_level=new B(this,()=>this._levelSource());static getConfigForm(){return ot(V(super.getConfigForm()),!0)}checkConfig(e){D(e),st(e)}getCardSize(){return 24}getGridOptions(){return{columns:"full",min_columns:9}}renderContent(e){return c`${this._renderHeader(e)}
            <div class="areas">
                <div class="area">
                    ${this._renderDial()} ${this._renderSteps()} ${this._renderRouteLists()}
                </div>
                ${this._renderPeq()}
                <div class="area side">${this._level.render(this._notice())} ${this._renderActions()}</div>
            </div>
            ${this._has("peqBoost")?this._renderEditor():u}`}_renderPeq(){let e=[this._renderProfile(),this._renderCurve(!0),this._has("peqBoost")?this._renderEditorButton():u,this._renderChips()].filter(t=>t!==u);return e.length?c`<div class="area sound">${e}</div>`:u}};for(let[i,e,t]of[["topping-control-small-card",ft,"small"],["topping-control-dial-card",lt,"dial"],["topping-control-medium-card",ct,"medium"],["topping-control-large-card",dt,"large"],["topping-control-wide-card",gt,"wide"],["topping-control-peq-card",pt,"peq"],["topping-control-level-card",mt,"level"],["topping-control-settings-card",ht,"settings"],["topping-control-buttons-card",at,"buttons"]])customElements.get(i)||(customElements.define(i,e),window.customCards??=[],window.customCards.push({type:i,get name(){return a.cards[t].name},get description(){return a.cards[t].description},documentationURL:"https://github.com/RoniSeppala/ha-topping-control",preview:!0}));var di=()=>ye(document.documentElement.lang);new MutationObserver(di).observe(document.documentElement,{attributeFilter:["lang"]});di();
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
lit-html/directives/repeat.js:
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
