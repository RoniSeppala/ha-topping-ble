/* Generated from frontend/ by npm run build. Do not edit. */
var Me=globalThis,Ne=Me.ShadowRoot&&(Me.ShadyCSS===void 0||Me.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,$t=Symbol(),sn=new WeakMap,_e=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==$t)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(Ne&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=sn.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&sn.set(t,e))}return e}toString(){return this.cssText}},on=r=>new _e(typeof r=="string"?r:r+"",void 0,$t),Ct=(r,...e)=>{let t=r.length===1?r[0]:e.reduce((n,i,s)=>n+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+r[s+1],r[0]);return new _e(t,r,$t)},an=(r,e)=>{if(Ne)r.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),i=Me.litNonce;i!==void 0&&n.setAttribute("nonce",i),n.textContent=t.cssText,r.appendChild(n)}},Et=Ne?r=>r:r=>r instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return on(t)})(r):r;var{is:mi,defineProperty:_i,getOwnPropertyDescriptor:gi,getOwnPropertyNames:vi,getOwnPropertySymbols:bi,getPrototypeOf:yi}=Object,Fe=globalThis,ln=Fe.trustedTypes,xi=ln?ln.emptyScript:"",wi=Fe.reactiveElementPolyfillSupport,ge=(r,e)=>r,Tt={toAttribute(r,e){switch(e){case Boolean:r=r?xi:null;break;case Object:case Array:r=r==null?r:JSON.stringify(r)}return r},fromAttribute(r,e){let t=r;switch(e){case Boolean:t=r!==null;break;case Number:t=r===null?null:Number(r);break;case Object:case Array:try{t=JSON.parse(r)}catch{t=null}}return t}},cn=(r,e)=>!mi(r,e),dn={attribute:!0,type:String,converter:Tt,reflect:!1,useDefault:!1,hasChanged:cn};Symbol.metadata??=Symbol("metadata"),Fe.litPropertyMetadata??=new WeakMap;var M=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=dn){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),i=this.getPropertyDescriptor(e,n,t);i!==void 0&&_i(this.prototype,e,i)}}static getPropertyDescriptor(e,t,n){let{get:i,set:s}=gi(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:i,set(o){let l=i?.call(this);s?.call(this,o),this.requestUpdate(e,l,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??dn}static _$Ei(){if(this.hasOwnProperty(ge("elementProperties")))return;let e=yi(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(ge("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ge("properties"))){let t=this.properties,n=[...vi(t),...bi(t)];for(let i of n)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,i]of t)this.elementProperties.set(n,i)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let i=this._$Eu(t,n);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let i of n)t.unshift(Et(i))}else e!==void 0&&t.push(Et(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return an(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,n);if(i!==void 0&&n.reflect===!0){let s=(n.converter?.toAttribute!==void 0?n.converter:Tt).toAttribute(t,n.type);this._$Em=e,s==null?this.removeAttribute(i):this.setAttribute(i,s),this._$Em=null}}_$AK(e,t){let n=this.constructor,i=n._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let s=n.getPropertyOptions(i),o=typeof s.converter=="function"?{fromAttribute:s.converter}:s.converter?.fromAttribute!==void 0?s.converter:Tt;this._$Em=i;let l=o.fromAttribute(t,s.type);this[i]=l??this._$Ej?.get(i)??l,this._$Em=null}}requestUpdate(e,t,n,i=!1,s){if(e!==void 0){let o=this.constructor;if(i===!1&&(s=this[e]),n??=o.getPropertyOptions(e),!((n.hasChanged??cn)(s,t)||n.useDefault&&n.reflect&&s===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:i,wrapped:s},o){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),s!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,s]of this._$Ep)this[i]=s;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[i,s]of n){let{wrapped:o}=s,l=this[i];o!==!0||this._$AL.has(i)||l===void 0||this.C(i,void 0,s,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};M.elementStyles=[],M.shadowRootOptions={mode:"open"},M[ge("elementProperties")]=new Map,M[ge("finalized")]=new Map,wi?.({ReactiveElement:M}),(Fe.reactiveElementVersions??=[]).push("2.1.2");var St=globalThis,un=r=>r,He=St.trustedTypes,pn=He?He.createPolicy("lit-html",{createHTML:r=>r}):void 0,Rt="$lit$",N=`lit$${Math.random().toFixed(9).slice(2)}$`,qt="?"+N,$i=`<${qt}>`,K=document,be=()=>K.createComment(""),ye=r=>r===null||typeof r!="object"&&typeof r!="function",Pt=Array.isArray,vn=r=>Pt(r)||typeof r?.[Symbol.iterator]=="function",kt=`[ 	
\f\r]`,ve=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,hn=/-->/g,fn=/>/g,G=RegExp(`>|${kt}(?:([^\\s"'>=/]+)(${kt}*=${kt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),mn=/'/g,_n=/"/g,bn=/^(?:script|style|textarea|title)$/i,At=r=>(e,...t)=>({_$litType$:r,strings:e,values:t}),c=At(1),q=At(2),fr=At(3),T=Symbol.for("lit-noChange"),u=Symbol.for("lit-nothing"),gn=new WeakMap,j=K.createTreeWalker(K,129);function yn(r,e){if(!Pt(r)||!r.hasOwnProperty("raw"))throw Error("invalid template strings array");return pn!==void 0?pn.createHTML(e):e}var xn=(r,e)=>{let t=r.length-1,n=[],i,s=e===2?"<svg>":e===3?"<math>":"",o=ve;for(let l=0;l<t;l++){let d=r[l],p,f,h=-1,m=0;for(;m<d.length&&(o.lastIndex=m,f=o.exec(d),f!==null);)m=o.lastIndex,o===ve?f[1]==="!--"?o=hn:f[1]!==void 0?o=fn:f[2]!==void 0?(bn.test(f[2])&&(i=RegExp("</"+f[2],"g")),o=G):f[3]!==void 0&&(o=G):o===G?f[0]===">"?(o=i??ve,h=-1):f[1]===void 0?h=-2:(h=o.lastIndex-f[2].length,p=f[1],o=f[3]===void 0?G:f[3]==='"'?_n:mn):o===_n||o===mn?o=G:o===hn||o===fn?o=ve:(o=G,i=void 0);let _=o===G&&r[l+1].startsWith("/>")?" ":"";s+=o===ve?d+$i:h>=0?(n.push(p),d.slice(0,h)+Rt+d.slice(h)+N+_):d+N+(h===-2?l:_)}return[yn(r,s+(r[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},xe=class r{constructor({strings:e,_$litType$:t},n){let i;this.parts=[];let s=0,o=0,l=e.length-1,d=this.parts,[p,f]=xn(e,t);if(this.el=r.createElement(p,n),j.currentNode=this.el.content,t===2||t===3){let h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(i=j.nextNode())!==null&&d.length<l;){if(i.nodeType===1){if(i.hasAttributes())for(let h of i.getAttributeNames())if(h.endsWith(Rt)){let m=f[o++],_=i.getAttribute(h).split(N),v=/([.?@])?(.*)/.exec(m);d.push({type:1,index:s,name:v[2],strings:_,ctor:v[1]==="."?Ue:v[1]==="?"?Be:v[1]==="@"?De:W}),i.removeAttribute(h)}else h.startsWith(N)&&(d.push({type:6,index:s}),i.removeAttribute(h));if(bn.test(i.tagName)){let h=i.textContent.split(N),m=h.length-1;if(m>0){i.textContent=He?He.emptyScript:"";for(let _=0;_<m;_++)i.append(h[_],be()),j.nextNode(),d.push({type:2,index:++s});i.append(h[m],be())}}}else if(i.nodeType===8)if(i.data===qt)d.push({type:2,index:s});else{let h=-1;for(;(h=i.data.indexOf(N,h+1))!==-1;)d.push({type:7,index:s}),h+=N.length-1}s++}}static createElement(e,t){let n=K.createElement("template");return n.innerHTML=e,n}};function Q(r,e,t=r,n){if(e===T)return e;let i=n!==void 0?t._$Co?.[n]:t._$Cl,s=ye(e)?void 0:e._$litDirective$;return i?.constructor!==s&&(i?._$AO?.(!1),s===void 0?i=void 0:(i=new s(r),i._$AT(r,t,n)),n!==void 0?(t._$Co??=[])[n]=i:t._$Cl=i),i!==void 0&&(e=Q(r,i._$AS(r,e.values),i,n)),e}var Ie=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,i=(e?.creationScope??K).importNode(t,!0);j.currentNode=i;let s=j.nextNode(),o=0,l=0,d=n[0];for(;d!==void 0;){if(o===d.index){let p;d.type===2?p=new ee(s,s.nextSibling,this,e):d.type===1?p=new d.ctor(s,d.name,d.strings,this,e):d.type===6&&(p=new Ve(s,this,e)),this._$AV.push(p),d=n[++l]}o!==d?.index&&(s=j.nextNode(),o++)}return j.currentNode=K,i}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},ee=class r{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,i){this.type=2,this._$AH=u,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=Q(this,e,t),ye(e)?e===u||e==null||e===""?(this._$AH!==u&&this._$AR(),this._$AH=u):e!==this._$AH&&e!==T&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):vn(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==u&&ye(this._$AH)?this._$AA.nextSibling.data=e:this.T(K.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,i=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=xe.createElement(yn(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===i)this._$AH.p(t);else{let s=new Ie(i,this),o=s.u(this.options);s.p(t),this.T(o),this._$AH=s}}_$AC(e){let t=gn.get(e.strings);return t===void 0&&gn.set(e.strings,t=new xe(e)),t}k(e){Pt(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,i=0;for(let s of e)i===t.length?t.push(n=new r(this.O(be()),this.O(be()),this,this.options)):n=t[i],n._$AI(s),i++;i<t.length&&(this._$AR(n&&n._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=un(e).nextSibling;un(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},W=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,i,s){this.type=1,this._$AH=u,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=s,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=u}_$AI(e,t=this,n,i){let s=this.strings,o=!1;if(s===void 0)e=Q(this,e,t,0),o=!ye(e)||e!==this._$AH&&e!==T,o&&(this._$AH=e);else{let l=e,d,p;for(e=s[0],d=0;d<s.length-1;d++)p=Q(this,l[n+d],t,d),p===T&&(p=this._$AH[d]),o||=!ye(p)||p!==this._$AH[d],p===u?e=u:e!==u&&(e+=(p??"")+s[d+1]),this._$AH[d]=p}o&&!i&&this.j(e)}j(e){e===u?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},Ue=class extends W{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===u?void 0:e}},Be=class extends W{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==u)}},De=class extends W{constructor(e,t,n,i,s){super(e,t,n,i,s),this.type=5}_$AI(e,t=this){if((e=Q(this,e,t,0)??u)===T)return;let n=this._$AH,i=e===u&&n!==u||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,s=e!==u&&(n===u||i);i&&this.element.removeEventListener(this.name,this,n),s&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},Ve=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){Q(this,e)}},wn={M:Rt,P:N,A:qt,C:1,L:xn,R:Ie,D:vn,V:Q,I:ee,H:W,N:Be,U:De,B:Ue,F:Ve},Ci=St.litHtmlPolyfillSupport;Ci?.(xe,ee),(St.litHtmlVersions??=[]).push("3.3.3");var $n=(r,e,t)=>{let n=t?.renderBefore??e,i=n._$litPart$;if(i===void 0){let s=t?.renderBefore??null;n._$litPart$=i=new ee(e.insertBefore(be(),s),s,void 0,t??{})}return i._$AI(r),i};var Ot=globalThis,H=class extends M{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=$n(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return T}};H._$litElement$=!0,H.finalized=!0,Ot.litElementHydrateSupport?.({LitElement:H});var Ei=Ot.litElementPolyfillSupport;Ei?.({LitElement:H});(Ot.litElementVersions??=[]).push("4.2.2");var Lt={unknown:"Unknown",unconfirmed:"Waiting for confirmation",power:"Power",powerOff:"Standby",volume:"Volume",volumeUp:"Increase volume",volumeDown:"Decrease volume",mute:"Mute",muted:"Muted",muteUnknown:"Mute: Unknown",input:"Input",output:"Output",cards:{small:{name:"TOPPING Control small",description:"Power, volume, input and output in little space."},dial:{name:"TOPPING Control dial",description:"A large volume dial, with input and output."},medium:{name:"TOPPING Control medium",description:"Volume, input and output, and the PEQ with its curve, high gain and crossfeed."},large:{name:"TOPPING Control large",description:"Everything for listening: a volume dial, inputs, outputs, sound and the buttons A, B, C1 and C2."},wide:{name:"TOPPING Control wide",description:"A control panel for a wide section or a whole page, with the PEQ curve and the input level."},peq:{name:"TOPPING Control PEQ",description:"Extra card: shows and changes the filters of the active PEQ slot."},level:{name:"TOPPING Control input level",description:"Extra card: the level and the spectrum of the input signal, in large."},settings:{name:"TOPPING Control settings",description:"Extra card: the settings of the device in four tabs."},buttons:{name:"TOPPING Control buttons",description:"Extra card: the buttons A, B, C1 and C2 of the remote control."}},settings:"Settings",advanced:"Advanced",offline:"Not connected",unavailable:"Unavailable",tuning:"Audio tuning",sound:"Sound & DSP",peq:"PEQ",peqProfile:"PEQ profile",preset:"Preset",on:"On",off:"Off",curve:"Calculated PEQ curve",curveOf:"Calculated PEQ curve, between {lowest} and {highest}",left:"Left",right:"Right",gain:"Gain",highGain:"High gain",crossfeed:"Crossfeed",filter:"PCM filter",display:"Display",theme:"{name} theme",peqName:"{name} ({slot})",peqNames:"Names of the PEQ slots",actions:{title:"Buttons of the remote control",scene:"Scene",hint:"A scene takes about five seconds. A press can be refused, because it can recall a louder level.",pressing:"Waiting for the device to run the function of the button.",recalling:"The device is recalling the scene. This takes five seconds or longer. Until then, only mute works.",dacMode:"These buttons cannot be used while the line out mode is DAC.",unknownFunction:"A button cannot be used while its function is unknown."},choices:"Choices on the device",offeredHint:"Only the marked choices are offered on the other cards, and by the knob and the remote control.",choiceInUse:"This choice is in use, so it cannot be turned off",choiceGroups:{enabledInputs:"Inputs",enabledOutputs:"Outputs",enabledPeqSlots:"PEQ slots",enabledFilters:"PCM filters",enabledCrossfeed:"Crossfeed presets"},close:"Close",peqEditor:{open:"Edit filters",channel:"Channel",both:"Left and right",differ:"The left and the right channel differ, so you can change only one of them at a time.",filters:"Filters",preamp:"Preamp",filterName:"Filter {number}",type:"Type",types:{peaking:"Peaking",low_pass:"Low-pass",high_pass:"High-pass",low_shelf:"Low shelf",high_shelf:"High shelf"},frequency:"Frequency",gain:"Gain",boost:"Possible boost: {boost}. Permitted: {maximum}.",refused:"This change is not sent, because its possible boost would be above the permitted {maximum}, or is not known.",invalid:"Enter a number from {lowest} to {highest}.",unknown:"The filters of the active PEQ slot are not known.",outdated:"To change the filters, update TOPPING Control. If you have already done that, restart Home Assistant.",dacMode:"The PEQ cannot be changed while the line out mode is DAC.",failed:"The change was not confirmed. The card shows the values that the device reported last."},peqProfiles:{title:"PEQ profiles",new:"New",load:"Import",rename:"Rename",export:"Export",newTitle:"New PEQ profile",importTitle:"Import a PEQ profile",renameTitle:"Rename: {profile}",exportTitle:"Export: {profile}",name:"Name of the profile",text:"Profile as text",flat:"The new profile is flat: it neither raises nor lowers any frequency.",format:"Paste a profile in the format of AutoEq or Equalizer APO, or choose a text file.",chooseFile:"Choose file",louder:"The device selects the new profile at once. If PEQ is on, the sound changes immediately and can become louder. Lower the volume first.",confirmNew:"Add profile",confirmImport:"Import profile",confirmRename:"Rename profile",adding:"The profile is being added. This takes a few seconds. Until then, the filters cannot be changed.",renaming:"The profile is being renamed. This takes a few seconds. Until then, the filters cannot be changed.",added:"The profile was added, and the device has selected it.",renamed:"The profile has its new name.",full:"The device has {maximum} PEQ profiles, so there is no room for another one. You can delete profiles in the TOPPING app.",countUnknown:"The number of PEQ profiles is not known, so none can be added.",changed:"This slot has another profile or name now. Close this form and start again.",noAnswer:"There was no clear answer. The profiles may have been changed, so check them before you try again.",closeMessage:"Close message",copy:"Copy",copied:"The text was copied.",copyFailed:"The text could not be copied. It is selected, so you can copy it yourself.",download:"Download",exportFailed:"The profile could not be exported.",fileFailed:"This file cannot be used. Choose a text file with a PEQ profile."},inputLevel:{title:"Input level",hint:"The signal before PEQ, mute and volume.",waiting:"Waiting for the device",freshConnection:"The input level needs the persistent connection. You can choose it in the options of TOPPING Control.",noData:"The device is not sending an input level at the moment."},form:{device_id:"Device",name:"Name",input_level:"Show the input level"},hint:{noDevice:"Select a TOPPING device in the settings of this card.",notFound:"The selected device was not found, or it has no TOPPING Control entities."},notice:{disconnected:"There is no connection to Home Assistant. The values can be out of date.",unreachable:"Monitoring is turned off, or the device cannot be reached.",muted:"The volume cannot be changed while the device is muted.",fixedVolume:"The volume is fixed, because the line out mode is DAC.",noLimit:"The volume can only be turned down until you set a maximum volume in the options of TOPPING Control.",unavailable:"Some controls are not available at the moment.",unknownState:"The device cannot be controlled at the moment."},controlState:{disabled:"To control the device, turn on “Device control” in the options of TOPPING Control.",no_connection:"There is no connection to the device.",confirming:"Waiting for the device to confirm a change.",standby:"The device is in standby. Turn it on to use the other controls.",unsupported_firmware:"Control has not been tested with the firmware of this device, so it stays off.",unsupported_setting:"Control is not supported with the present settings of the device."},unsupportedSetting:"Control is not supported with the present settings of the device: {detail}"};var Sn="TOPPING DX5 II",a=Ft(Lt,void 0),Cn=new URL(import.meta.url),ki=3e4,En="en",Mt=1/0,Tn=0,Nt=new Set;function Rn(r){return Nt.add(r),()=>Nt.delete(r)}function we(r){let e=r&&/^[a-z]+(-[a-z0-9]+)*$/i.test(r)?r:"en";e===En&&Date.now()<Mt||(En=e,Mt=1/0,Si(e))}async function Si(r){let e=++Tn,t,n=!1;if(r!=="en")try{let i=await fetch(new URL(`translations/${r}.json${Cn.search}`,Cn));i.ok?t=await i.json():n=i.status!==404}catch{n=!0}if(e===Tn){Mt=n?Date.now()+ki:1/0,Object.assign(a,Ft(Lt,t));for(let i of Nt)i()}}function Ft(r,e){return Object.fromEntries(Object.entries(r).map(([t,n])=>{let i=Ri(e)&&Object.hasOwn(e,t)?e[t]:void 0;return typeof n!="string"?[t,Ft(n,i)]:[t,qi(i,n)?i:n]}))}function Ri(r){return typeof r=="object"&&r!==null}function qi(r,e){return typeof r=="string"&&r.trim()!==""&&kn(r)===kn(e)}function kn(r){return[...new Set(r.match(/\{\w+\}/g))].sort().join()}function $(r,e){return r.replace(/\{(\w+)\}/g,(t,n)=>Object.hasOwn(e,n)?e[n]:t)}function Pi({language:r,number_format:e}){switch(e){case"comma_decimal":return["en-US","en"];case"decimal_comma":return["de","es","it"];case"space_comma":return["fr","sv","cs"];case"quote_decimal":return["de-CH"];case"none":return"en-US";case"system":return;default:return r}}function qn(r,e){let t=r?.number_format==="none"?{...e,useGrouping:!1}:e;try{return new Intl.NumberFormat(r&&Pi(r),t)}catch{return new Intl.NumberFormat("en-GB",t)}}function E(r,e,t,n,i={}){let s=qn(n,{...i,minimumFractionDigits:e,maximumFractionDigits:t}),o=r<=0&&s.format(-r)===s.format(0);return s.format(o?0:r).replace("-","−")}function Pn(r,e){let t=qn(e,{useGrouping:!0}),n=Array.from({length:10},(h,m)=>t.format(m)),i=t.formatToParts(1234567).find(({type:h})=>h==="group")?.value,s=[...r.trim()].map(h=>n.includes(h)?String(n.indexOf(h)):h).join("").replace(/[\u061c\u200e\u200f]/g,"").replace(/^[−–]/,"-").replace("٫","."),o=h=>h.replace(/[\s\u00a0\u202f]/g," ").replace("’","'"),l=i?o(s).split(o(i)):[],[d="",...p]=l,f=p.at(-1)??"";return/^[-+]?[1-9]\d{0,2}$/.test(d)&&p.slice(0,-1).every(h=>/^\d{3}$/.test(h))&&/^\d{3}([.,]\d+)?$/.test(f)&&(s=l.join("")),/^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s)?Number(s.replace(",","."))+0:void 0}function P(r,e,t){let n=e!==void 0&&Number.isInteger(e)&&Number.isInteger(r)?0:1;return`${E(r,n,n,t)} dB`}var F={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},ze=r=>(...e)=>({_$litDirective$:r,values:e}),te=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:Ai}=wn,An=r=>r;var Ln=r=>r.strings===void 0,On=()=>document.createComment(""),ne=(r,e,t)=>{let n=r._$AA.parentNode,i=e===void 0?r._$AB:e._$AA;if(t===void 0){let s=n.insertBefore(On(),i),o=n.insertBefore(On(),i);t=new Ai(s,o,r,r.options)}else{let s=t._$AB.nextSibling,o=t._$AM,l=o!==r;if(l){let d;t._$AQ?.(r),t._$AM=r,t._$AP!==void 0&&(d=r._$AU)!==o._$AU&&t._$AP(d)}if(s!==i||l){let d=t._$AA;for(;d!==s;){let p=An(d).nextSibling;An(n).insertBefore(d,i),d=p}}}return t},I=(r,e,t=r)=>(r._$AI(e,t),r),Oi={},Ge=(r,e=Oi)=>r._$AH=e,Mn=r=>r._$AH,je=r=>{r._$AR(),r._$AA.remove()};var S=ze(class extends te{constructor(r){if(super(r),r.type!==F.PROPERTY&&r.type!==F.ATTRIBUTE&&r.type!==F.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Ln(r))throw Error("`live` bindings can only contain a single expression")}render(r){return r}update(r,[e]){if(e===T||e===u)return e;let t=r.element,n=r.name;if(r.type===F.PROPERTY){if(e===t[n])return T}else if(r.type===F.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(n))return T}else if(r.type===F.ATTRIBUTE&&t.getAttribute(n)===e+"")return T;return Ge(r),e}});var Nn=(r,e,t)=>{let n=new Map;for(let i=e;i<=t;i++)n.set(r[i],i);return n},Ke=ze(class extends te{constructor(r){if(super(r),r.type!==F.CHILD)throw Error("repeat() can only be used in text expressions")}dt(r,e,t){let n;t===void 0?t=e:e!==void 0&&(n=e);let i=[],s=[],o=0;for(let l of r)i[o]=n?n(l,o):o,s[o]=t(l,o),o++;return{values:s,keys:i}}render(r,e,t){return this.dt(r,e,t).values}update(r,[e,t,n]){let i=Mn(r),{values:s,keys:o}=this.dt(e,t,n);if(!Array.isArray(i))return this.ut=o,s;let l=this.ut??=[],d=[],p,f,h=0,m=i.length-1,_=0,v=s.length-1;for(;h<=m&&_<=v;)if(i[h]===null)h++;else if(i[m]===null)m--;else if(l[h]===o[_])d[_]=I(i[h],s[_]),h++,_++;else if(l[m]===o[v])d[v]=I(i[m],s[v]),m--,v--;else if(l[h]===o[v])d[v]=I(i[h],s[v]),ne(r,d[v+1],i[h]),h++,v--;else if(l[m]===o[_])d[_]=I(i[m],s[_]),ne(r,i[h],i[m]),m--,_++;else if(p===void 0&&(p=Nn(o,_,v),f=Nn(l,h,m)),p.has(l[h]))if(p.has(l[m])){let b=f.get(o[_]),R=b!==void 0?i[b]:null;if(R===null){let z=ne(r,i[h]);I(z,s[_]),d[_]=z}else d[_]=I(R,s[_]),ne(r,i[h],R),i[b]=null;_++}else je(i[m]),m--;else je(i[h]),h++;for(;_<=v;){let b=ne(r,d[v+1]);I(b,s[_]),d[_++]=b}for(;h<=m;){let b=i[h++];b!==null&&je(b)}return this.ut=o,Ge(r,d),T}});var Ht="topping_control",Fn={powerControl:"switch.power_control",muteControl:"switch.mute_control",volumeControl:"number.volume_control",inputControl:"select.input_control",outputControl:"select.output_control",power:"binary_sensor.power",mute:"binary_sensor.mute",volume:"sensor.volume",input:"sensor.input",output:"sensor.output",outputMode:"sensor.output_mode",controlState:"sensor.control_state",peqControl:"switch.peq_control",peqSlotControl:"select.peq_index_control",gainControl:"select.headphone_gain_control",filterControl:"select.filter_control",crossfeedTypeControl:"select.crossfeed_type_control",crossfeedCControl:"select.convolution_control",crossfeedSControl:"select.simple_control",brightnessControl:"select.brightness_type_control",themeControl:"select.theme_control",gain:"sensor.headphone_gain",samplingRate:"sensor.sampling_rate",peqBoost:"sensor.peq_boost",buttonAControl:"button.button_a",buttonBControl:"button.button_b",sceneC1Control:"button.scene_c1",sceneC2Control:"button.scene_c2",buttonAFunction:"select.remote_a_key_function_control",buttonBFunction:"select.remote_b_key_function_control",inputOptionControl:"select.input_option_control",usbModeControl:"select.usb_mode_control",bluetoothAudioControl:"select.audio_bt_enable_control",aptxControl:"switch.aptx_enable_control",spdifControl:"select.spdif_select_control",balanceControl:"number.balance_control",stepControl:"select.step_control",polarityControl:"select.polarity_control",modeControl:"select.mode_control",languageControl:"select.language_control",displayModeControl:"select.display_mode_control",dimTimeoutControl:"select.dim_screen_timeout_control",dimTypeControl:"select.dim_screen_type_control",vuLevelControl:"select.vu_meter_level_control",vuDisplayControl:"select.vu_display_mode_control",powerTriggerControl:"select.power_trigger_control",triggerOutControl:"select.trigger_out_control",volumeMemoryControl:"select.volume_memory_mode_control",peqMemoryControl:"select.peq_memory_mode_control",crossfeedMemoryControl:"select.crossfeed_memory_mode_control",remoteEnableControl:"switch.remote_enable_control",knobControl:"select.multifunction_key_control",knobDoubleControl:"select.multifunction_double_key_control",remoteMuteControl:"select.remote_mute_control",enabledInputs:"sensor.enabled_inputs",enabledOutputs:"sensor.enabled_outputs",enabledFilters:"sensor.enabled_filters",enabledPeqSlots:"sensor.enabled_peq_slots",enabledCrossfeed:"sensor.enabled_crossfeed_presets"},Qe=["powerControl","muteControl","volumeControl","inputControl","outputControl","power","mute","volume","input","output","outputMode","controlState"];function We(r){let[e,t]=Fn[r].split(".");return`component.${Ht}.entity.${e}.${t}.name`}function Hn(r){return r.endsWith("Control")}var Li=new Map(Object.entries(Fn).map(([r,e])=>[e,r]));function In(r,e,t){let n={};for(let i of Object.values(r)){if(i?.device_id!==e||i.platform!==Ht)continue;let s=i.entity_id.split(".",1)[0],o=Li.get(`${s}.${i.translation_key}`);o&&t.includes(o)&&(n[o]??=i.entity_id)}return n}function Un(r){return Object.values(r).find(e=>e?.platform===Ht&&e.device_id)?.device_id}function y(r){return r&&!["unavailable","unknown",""].includes(r.state)?r:void 0}function x(r){return r?.attributes.pending===!0}var Mi={off:["off","Off"],cPresets:["c_presets","C presets"],sPresets:["s_presets","S presets"],c1:["c1","C1: Small Room"],c2:["c2","C2: Studio"],s1:["s1","S1: Improved"],s2:["s2","S2: bs2b-Default"],s3:["s3","S3: bs2b-ChuMoy"],s4:["s4","S4: bs2b-JanMeier"],low:["low","Low"],high:["high","High"],dac:["dac","DAC"]};function w(r,e){return r!==void 0&&Mi[e].includes(r)}function ie(r,e){return r?.find(t=>w(t,e))}function It(r){return r.split(":",1)[0].replace(/^[a-z]_?\d+$/,e=>e.toUpperCase().replace("_","-"))}var Ye=Array.from({length:10},(r,e)=>`EQ${e+1}`),Ni={USB:"mdi:usb",OPT:"mdi:toslink",COAX:"mdi:audio-input-rca",BT:"mdi:bluetooth"};function Bn(r,e){return r==="input"?Ni[e]??"mdi:login-variant":e.startsWith("HPA")?"mdi:headphones":e.startsWith("LO")?"mdi:speaker":"mdi:speaker-multiple"}function Je(r){return typeof r=="number"&&Number.isFinite(r)?r:void 0}function re(r){return r!==void 0&&/^-?\d+(\.\d+)?$/.test(r)?Number(r)+0:void 0}function Ut(r){let e=Je(r?.attributes.step);return e!==void 0&&e>0?e:void 0}function Dn(r,e,t){let n=Math.floor((r-e)/t+1e-6);return Math.round((e+n*t)*1e6)/1e6+0}function Ze(r){let e=re(r?.state),t=Je(r?.attributes.min),n=Je(r?.attributes.max),i=Ut(r);if(e===void 0||t===void 0||n===void 0||i===void 0)return;let s=Je(r?.attributes.effective_maximum_db),o=Dn(Math.min(n,s??e),t,i);return o<t?void 0:{min:t,step:i,ceiling:o,level:e,limited:s!==void 0}}function $e(r,e){let t=Dn(e,r.min,r.step);return Math.max(r.min,Math.min(t,r.ceiling))}function se(r,e,t){let n=$e(r,e+t*r.step);return(n-e)*t>0?n:void 0}var Vn=["powerControl","muteControl","volumeControl","inputControl","outputControl"],zn={volume:"volumeControl",input_type:"inputControl",output_type:"outputControl",headphone_gain:"gainControl",step:"stepControl",mode:"modeControl",balance:"balanceControl",power_trigger:"powerTriggerControl",trigger_out:"triggerOutControl",remote_mute:"remoteMuteControl",volume_memory_mode:"volumeMemoryControl",peq_memory_mode:"peqMemoryControl",crossfeed_memory_mode:"crossfeedMemoryControl",input_options:"enabledInputs",output_options:"enabledOutputs"};function Fi(r,e){return typeof r=="string"&&Object.hasOwn(zn,r)&&e?.localize?.(We(zn[r]))||void 0}function Xe(r,e){let t=y(r("controlState")),n=t?.state;if(t&&n!=="available"){let s=Fi(t.attributes.detail,e);return n==="unsupported_setting"&&s?$(a.unsupportedSetting,{detail:s}):Object.hasOwn(a.controlState,n??"")?a.controlState[n??""]:a.notice.unknownState}if(!t&&!Vn.some(s=>y(r(s))))return a.notice.unreachable;let i=Ze(y(r("volumeControl")));if(r("volumeControl")&&!i){if(w(r("outputMode")?.state,"dac"))return a.notice.fixedVolume;if((y(r("muteControl"))??r("mute"))?.state==="on")return a.notice.muted}return Vn.some(s=>r(s)&&!y(r(s)))?(y(r("powerControl"))??r("power"))?.state==="off"?a.controlState.standby:a.notice.unavailable:r("volumeControl")&&!i?a.notice.unavailable:i&&!i.limited?a.notice.noLimit:void 0}var Hi=100,et=class extends H{static properties={hass:{attribute:!1,noAccessor:!0},_config:{state:!0},_drag:{state:!0}};roles=Qe;_hass;_ids={};_seen=[];_output;_staleStates;_requested={};_request;_gesture;_held;_ignoreSlider=!1;_releaseTimer;_stopTexts;static getConfigForm(){return{schema:[{name:"device_id",required:!0,selector:{device:{filter:{integration:"topping_control"}}}},{name:"name",selector:{text:{}}}],computeLabel:e=>a.form[e.name]}}static getStubConfig(e){we(e.locale?.language);let t=Un(e.entities);return t?{device_id:t}:{}}setConfig(e){if(typeof e!="object"||e===null||Array.isArray(e))throw new Error("The card configuration must be an object");for(let t of["device_id","name"])if(e[t]!==void 0&&typeof e[t]!="string")throw new Error(`The card option ${t} must be text`);this.checkConfig(e),this._forgetVolume(),this._config=e,this._findEntities()}checkConfig(e){}defaultName(){}contentClass(){return"content"}get hass(){return this._hass}set hass(e){let t=this._hass,n=this._isLive();this._hass=e,e&&we(e.locale?.language),e?.connected===!1?this._staleStates=e.states:e?.states!==this._staleStates&&(this._staleStates=void 0);let i=this._config?.device_id;if(t?.entities!==e?.entities)this._findEntities();else if(n===this._isLive()&&t?.locale?.language===e?.locale?.language&&t?.locale?.number_format===e?.locale?.number_format&&t?.formatEntityState===e?.formatEntityState&&(!i||t?.devices[i]===e?.devices[i])&&Object.values(this._ids).every((s,o)=>this._seen[o]===e?.states[s]))return;this._seen=Object.values(this._ids).map(s=>e?.states[s]),this._checkVolume(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._stopTexts=Rn(()=>this.requestUpdate()),this.requestUpdate()}disconnectedCallback(){super.disconnectedCallback(),this._stopTexts?.(),this._forgetVolume(),this._forgetPress()}_findEntities(){let e=this._config?.device_id,t=this._hass&&e?In(this._hass.entities,e,this.roles):{};this._seen=[],JSON.stringify(t)!==JSON.stringify(this._ids)&&(this._ids=t,this._requested={})}_isLive(){return this._staleStates===void 0}_entity(e){if(Hn(e)&&!this._isLive())return;let t=this._ids[e];return t===void 0?void 0:this._hass?.states[t]}_format(e,t){let n=this._ids[e],i=n===void 0?void 0:this._hass?.states[n];return i&&this._hass?.formatEntityState(i,t)||t}async _call(e,t,n={}){let i=this._ids[e];if(i===void 0||!this._hass)return!1;this._onAction();let s=i.split(".",1)[0];try{return await this._hass.callService(s,t,n,{entity_id:i}),!0}catch(o){return this._ids[e]===i&&this._onRefusal(o,e),!1}finally{this.requestUpdate()}}_onAction(){}_onRefusal(e,t){}_toggle(e){let t=this._entity(e)?.state;t==="on"?this._call(e,"turn_off"):t==="off"&&this._call(e,"turn_on")}async _selectOption(e,t){let n=this._entity(e);if(!Ce(n)?.includes(t)||!this._isNew(e,t)){this.requestUpdate();return}await this._sendValue(e,t,"select_option",{option:t})}_isNew(e,t,n=this._entity(e)?.state){return t!==n||t!==(this._requested[e]??n)}async _sendValue(e,t,n,i){let s=this._requested;s[e]=t,await this._call(e,n,i),s[e]===t&&delete s[e]}_selectValue(e,t){let n=ie(Ce(this._entity(e)),t);n!==void 0&&this._selectOption(e,n)}_volume(){return Ze(y(this._entity("volumeControl")))}_checkVolume(){let e=this._volume(),t=this._gesture,n=(this._entity("outputControl")??this._entity("output"))?.state,i=n!==this._output;this._output=n,t&&(!e||i||!Ii(t,e.level)||e.ceiling<t.range.ceiling||e.min!==t.range.min||e.step!==t.range.step)&&this._cancelDrag();let s=this._request;if(s&&e?.level!==s.level){let o=e?s.targets.indexOf(e.level):-1;e&&o>=0?(s.level=e.level,s.targets.splice(0,o)):this._request=void 0}}_forgetVolume(){(this._drag||this._gesture)&&this._cancelDrag(),this._request=void 0,this.requestUpdate()}_cancelDrag(){clearTimeout(this._releaseTimer),this._forgetDrag(),this._ignoreSlider=!0,this.requestUpdate()}_forgetDrag(){this._drag=void 0,this._gesture=void 0}_forgetPress(){this._held=void 0,window.removeEventListener("pointerup",this._liftPointer)}_takeHold(){let e=this._volume();this._ignoreSlider=!1,this._gesture=e&&{level:e.level,range:e,own:[...this._request?.targets??[]]}}async _setVolume(e,t){let n=this._request??={level:e.level,targets:[],target:t,calls:0};n.targets.push(t),n.target=t;let i=++n.calls;this._gesture?.own.push(t),this.requestUpdate();let s=await this._call("volumeControl","set_value",{value:t});if(!s){let o=this._gesture?.own??[],l=o.indexOf(t);l>=0&&o.splice(l,1)}this._request===n&&(!s||i===n.calls)&&(this._request=void 0,this.requestUpdate())}_stepVolume(e){this._drag&&this._cancelDrag();let t=this._volume(),n=t&&se(t,this._request?.target??t.level,e);t&&n!==void 0&&this._setVolume(t,n)}_pressPointer(e){e.button>0||(clearTimeout(this._releaseTimer),this._held={pointer:e.pointerId},this._drag=void 0,this._takeHold(),window.addEventListener("pointerup",this._liftPointer))}_pressKey(e){this._held&&("pointer"in this._held||e.repeat)||/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)||(clearTimeout(this._releaseTimer),this._held={key:e.key},this._takeHold(),this._ignoreSlider=e.repeat)}_liftPointer=e=>{if(this._held&&"pointer"in this._held&&this._held.pointer===e.pointerId){let{changed:t}=this._held;this._forgetPress(),t&&this._releaseVolume(),this._endGesture()}};_liftKey(e){this._held&&"key"in this._held&&this._held.key===e.key&&(this._held=void 0,this._endGesture())}_leaveSlider(){this._held&&"pointer"in this._held?this._cancelDrag():(this._held=void 0,this._endGesture())}_losePointer(){this._forgetPress(),this._cancelDrag()}_endGesture(){clearTimeout(this._releaseTimer),this._releaseTimer=setTimeout(()=>this._forgetDrag(),Hi)}_dragVolume(e){let t=e.target,n=this._volume(),i=re(t.value);if(this._ignoreSlider||!n||i===void 0){this.requestUpdate();return}this._gesture||this._takeHold(),this._drag=this._drag?{...this._drag,value:i}:{value:i,top:Number(t.max),range:n}}_changeSlider(){this._held&&"pointer"in this._held?this._held.changed=!0:this._releaseVolume()}_releaseVolume(){let e=this._drag;this._drag=void 0,this._held||(this._gesture=void 0,this._ignoreSlider=!1),this.requestUpdate();let t=this._volume();if(!e||!t||e.value===e.start)return;let n=this._request?.target??t.level,i=$e(t,e.value);e.value!==n&&i!==n&&this._setVolume(t,i)}_volumeView(){let e=this._entity("volumeControl"),t=this._volume(),n=t?this._drag?.value??this._request?.target??t.level:re(this._entity("volume")?.state),i=n===void 0?a.unknown:P(n,Ut(e),this._hass?.locale),s=Y(this._entity("muteControl")),o=(s??this._entity("mute"))?.state,l=o==="on",d=t!==void 0&&(this._request!==void 0||x(e));return{range:t,shown:n,level:i,mute:s,muteState:o,muted:l,pending:d}}render(){let e=this._hass,t=this._config;if(!e||!t)return u;let n=t.device_id?e.devices[t.device_id]:void 0,i=t.name||this.defaultName()||n?.name_by_user||n?.name||Sn;if(Object.keys(this._ids).length===0)return c`<ha-card>
                <div class="content">
                    <h2 class="name">${i}</h2>
                    <p class="hint secondary">
                        ${t.device_id?a.hint.notFound:a.hint.noDevice}
                    </p>
                </div>
            </ha-card>`;let s=this._isLive()?this._notice():a.notice.disconnected;return c`<ha-card>
            <div class=${this.contentClass()} @keydown=${Ui}>
                ${this.renderContent(i)}
                <div class="notice" role="status" aria-live="polite">
                    ${s?c`<p>${s}</p>`:u}
                </div>
            </div>
        </ha-card>`}_notice(){return Xe(e=>this._entity(e),this.hass)}_renderRange(e,t,n,i){return c`<input
            type="range"
            aria-label=${a.volume}
            aria-valuetext=${n}
            aria-busy=${i?"true":"false"}
            min=${e.min}
            max=${this._drag?.top??Math.max(e.ceiling,t)}
            step=${e.step}
            .value=${S(String(t))}
            @pointerdown=${this._pressPointer}
            @keydown=${this._pressKey}
            @keyup=${this._liftKey}
            @blur=${this._leaveSlider}
            @input=${this._dragVolume}
            @change=${this._changeSlider}
            @pointercancel=${this._losePointer}
            @touchcancel=${this._losePointer}
        />`}};function Ii(r,e){if(e===r.level)return!0;let t=r.own.indexOf(e);return t<0?!1:(r.level=e,r.own.splice(0,t+1),!0)}function Y(r){return r?.state==="on"||r?.state==="off"?r:void 0}function Ce(r){let e=y(r)?.attributes.options;return Array.isArray(e)&&e.every(t=>typeof t=="string")&&e.some(t=>t===r?.state)?e:void 0}function Ui(r){r.repeat&&r.target.localName==="button"&&r.preventDefault()}function Gn(r){let e=r.currentTarget;if(!(!(/^(Arrow|Page)|^(Home|End)$/.test(r.key)||r.key.length===1&&r.key!==" "&&!r.ctrlKey&&!r.metaKey)||Bi(e))){r.preventDefault();try{e.showPicker()}catch{}}}function Bi(r){try{return r.matches(":open")}catch{return!1}}var oe=[{name:"C1",value:"c1",kind:"cPresets",role:"crossfeedCControl"},{name:"C2",value:"c2",kind:"cPresets",role:"crossfeedCControl"},{name:"S1",value:"s1",kind:"sPresets",role:"crossfeedSControl"},{name:"S2",value:"s2",kind:"sPresets",role:"crossfeedSControl"},{name:"S3",value:"s3",kind:"sPresets",role:"crossfeedSControl"},{name:"S4",value:"s4",kind:"sPresets",role:"crossfeedSControl"}];var Di=["peaking","low_pass","high_pass","low_shelf","high_shelf"];function Ee(r){if(typeof r!="object"||r===null)return;let{preamp:e,filters:t}=r,{enabled:n,gain:i}=e??{};if(typeof n!="boolean"||!Array.isArray(t)||n&&!A(i))return;let s={gain:n?i:0,filters:[]};for(let o of t){if(o?.enabled===!1)continue;let{enabled:l,type:d,gain:p,frequency:f,q:h}=o??{};if(l!==!0||!tt(d)||!A(p)||!A(f)||!A(h)||f<=0||h<=0)return;s.filters.push({type:d,gain:p,frequency:f,q:h})}return s}function tt(r){return Di.includes(r)}function A(r){return typeof r=="number"&&Number.isFinite(r)}function Bt(r,e){return r.filters.reduce((t,n)=>t+Vi(n,e),r.gain)}function Vi({type:r,gain:e,frequency:t,q:n},i){let s=i/t,o=s*s;if(r==="low_pass"||r==="high_pass")return 20*Math.log10((r==="low_pass"?1:o)/Math.hypot(1-o,s/n));let l=10**(e/40),d,p;if(r==="peaking")d=[1-o,s*l/n],p=[1-o,s/(l*n)];else{let h=Math.sqrt(l)/n*s,m=[l-o,h],_=[1-l*o,h];[d,p]=r==="low_shelf"?[m,_]:[_,m]}let f=Math.hypot(...d)/Math.hypot(...p);return 20*Math.log10(f*(r==="peaking"?1:l))}function jn(r,e){return Array.from({length:e},(t,n)=>Bt(r,20*(2e4/20)**(n/(e-1))))}function Kn(r,e){return JSON.stringify(r)===JSON.stringify(e)}var U=240,O=84,zi=6,Qn=121,Gi=24,ji=[[20,20,""],[100,100,""],[1e3,1,"k"],[1e4,10,"k"]],Ki=[[20,20,""],[50,50,""],[100,100,""],[200,200,""],[500,500,""],[1e3,1,"k"],[2e3,2,"k"],[5e3,5,"k"],[1e4,10,"k"],[2e4,20,"k"]];function ae(r){return Math.min(1,Math.max(0,Math.log10(r/20)/3))}function nt({channels:r,off:e,locale:t,tall:n,marks:i}){let s=r.map(g=>jn(g,Qn)),o=s.flat(),l=Math.max(...o),d=Math.min(...o),p=n||i!==void 0,f=p?6:3,h=Math.max(6,Math.ceil(Math.max(l,Math.min(-d,Gi))/f)*f),m=g=>Math.min(O,Math.max(0,O/2-g/h*(O/2-zi))),_=g=>P(g,void 0,t),v=g=>E(g,0,0,t),b=g=>`${g>0?"+":""}${v(g)}`,R=g=>g.map((me,X)=>`${X?"L":"M"}${(X/(Qn-1)*U).toFixed(1)} ${m(me).toFixed(1)}`).join(""),z=R(s[0]),Le=p?Ki:ji,wt=p?[h/2,0,-h/2]:[0],fe=i?.find(g=>g.chosen);return c`<figure class="curve ${p?"large":""} ${n?"tall":""} ${e?"dimmed":""}">
        <div class="plot">
            <svg
                viewBox="0 0 ${U} ${O}"
                preserveAspectRatio="none"
                role="img"
                aria-label=${e?`${a.curve}: ${a.off}`:$(a.curveOf,{highest:_(l),lowest:_(d)})}
            >
                ${Le.slice(1).map(([g])=>q`<line class="grid" x1=${ae(g)*U} x2=${ae(g)*U} y1="0" y2=${O}></line>`)}
                ${wt.map(g=>q`<line class="grid" x1="0" x2=${U} y1=${m(g)} y2=${m(g)}></line>`)}
                ${fe?q`<line class="chosen" x1=${ae(fe.frequency)*U} x2=${ae(fe.frequency)*U} y1="0" y2=${O}></line>`:u}
                <path class="area" d="${z}L${U} ${O/2}L0 ${O/2}Z"></path>
                ${s[1]?q`<path class="line second" d=${R(s[1])}></path>`:u}
                <path class="line" d=${z}></path>
            </svg>
            ${p?[h,h/2,0,-h/2,-h].map((g,me,{length:X})=>c`<span class="scale at" style="--y: ${m(g)/O}" aria-hidden="true"
                              >${b(g)}${me===X-1?" dB":""}</span
                          >`):u}
            ${i?.map(g=>c`<span
                        class="mark ${g.chosen?"chosen":""}"
                        style="--x: ${ae(g.frequency)}; --y: ${m(g.level)/O}"
                        aria-hidden="true"
                        @click=${g.choose}
                        ><span>${g.name}</span></span
                    >`)}
        </div>
        ${p?u:c`<span class="scale top" aria-hidden="true">+${v(h)}</span>
                  <span class="scale bottom" aria-hidden="true">${v(-h)} dB</span>`}
        <figcaption aria-hidden="true">
            ${Le.map(([g,me,X])=>c`<span style="--at: ${ae(g)}">${v(me)}${X}</span>`)}
        </figcaption>
    </figure>`}function Te(r){return typeof r=="object"&&r!==null?r:void 0}function it(r){return A(r)?r:void 0}function Wn(r){return typeof r=="boolean"?r:void 0}function Yn(r){let e=Te(r),t=e?.filters;if(!e||!Array.isArray(t)||t.length===0||t.length>10)return;let n=Te(e.preamp);return[{enabled:Wn(n?.enabled),gain:it(n?.gain)},...t.map(i=>{let s=Te(i),o=s?.type;return{enabled:Wn(s?.enabled),type:tt(o)?o:void 0,frequency:it(s?.frequency),gain:it(s?.gain),q:it(s?.q)}})]}function Jn(r){let e=r?.slot,t=Yn(r?.left),n=Yn(r?.right);return typeof e=="string"&&t&&n&&t.length===n.length?{slot:e,left:t,right:n}:void 0}function Dt(r){let{min:e,max:t,step:n}=Te(r)??{};return A(e)&&A(t)&&A(n)&&e<t&&n>0?{min:e,max:t,step:n}:void 0}function Zn(r){let e=Te(r),t=Dt(e?.gain),n=Dt(e?.frequency),i=Dt(e?.q),s=e?.types,o=e?.maximum_boost;if(!(!t||!n||!i||!Array.isArray(s)||!A(o))&&!(n.min<=0||i.min<=0))return{gain:t,frequency:n,q:i,types:s.filter(tt),maximumBoost:o}}function zt(r){return r.type!=="low_pass"&&r.type!=="high_pass"}function Qi(r,e){let t={...r,...e};return(e.type!==void 0&&e.type!==r.type&&e.gain===void 0||!zt(t))&&(t.gain=0),t}function ke(r,{slot:e,channel:t,number:n,changes:i}){if(e!==r.slot)return r;let s=o=>o.map((l,d)=>d===n?Qi(l,i):l);return{slot:r.slot,left:t==="right"?r.left:s(r.left),right:t==="left"?r.right:s(r.right)}}function Gt(r,e){let t=(n,i)=>n===i||n!==void 0&&i!==void 0&&Math.abs(n-i)<1e-6;return r?.enabled===e?.enabled&&r?.type===e?.type&&t(r?.frequency,e?.frequency)&&t(r?.gain,e?.gain)&&t(r?.q,e?.q)}function st({left:r,right:e}){return r.every((t,n)=>Gt(t,e[n]))}function rt([r,...e]){if(r?.enabled===void 0||r.gain===void 0)return;let t=r.enabled||r.gain>0?r.gain:0;for(let{enabled:n,type:i,gain:s,q:o}of e){if(n===!1)continue;if(n===void 0||!i||s===void 0||o===void 0||o<=0)return;let l=i==="peaking"?0:Math.max(0,20*Math.log10(Math.SQRT2*o));t+=Math.max(0,s)+l}return Math.max(0,t)}function Xn({left:r,right:e}){let t=[rt(r),rt(e)];return t.includes(void 0)?void 0:Math.max(...t)}function jt(r,e,t){return["left","right"].every(n=>{let i=rt(r[n]),s=rt(e[n]);return s!==void 0&&(Math.round(s*10)/10<=t||i!==void 0&&s<=i+1e-9)})}function Kt([r,...e]){return Ee({preamp:r,filters:e})}function Vt({min:r,max:e,step:t},n){let i=r+Math.round((n-r)/t)*t;return Math.round(Math.min(e,Math.max(r,i))*1e6)/1e6+0}function Qt(r){return r!=="gain"}function Wt(r,{min:e,max:t},n){let i=Math.min(t,Math.max(e,n));return Qt(r)?Math.log(i/e)/Math.log(t/e):(i-e)/(t-e)}function Yt(r,e,t){let{min:n,max:i}=e;return Vt(e,Qt(r)?n*(i/n)**t:n+t*(i-n))}function ei(r,e,t,n){let i=Vt(e,Qt(r)?t*1.01**n:t+n*e.step);return Math.abs(i-t)<e.step*.99?Vt(e,t+Math.sign(n)*e.step):i}var Wi=100,ot=1e3,ti={peaking:"PK",low_pass:"LP",high_pass:"HP",low_shelf:"LS",high_shelf:"HS"},ni={frequency:"Hz",gain:"dB",q:""},at=class{locked=!1;_channel;_number=1;_hold;_press;_pending=[];_message;_aim;_timer;_host;constructor(e){this._host=e}reset(){this._drop(),this._aim&&(this._aim.over=!0),this._channel=void 0,this._number=1,this._pending=[],this._message=void 0}lock(){this.locked=!0,this._hold?.invalid&&(this._hold=void 0),this.letGo()}letGo(){clearTimeout(this._timer),this._hold&&(this._hold.over=!0),this._host.requestUpdate()}_losePointer(){this._forgetPress(),this.letGo()}_forgetPress(){window.removeEventListener("pointerup",this._liftPointer),this._press=void 0}_drop(){let e=this._hold;e&&(this._press?.hold===e||e.typing&&!e.invalid)?this._lose(e):this._hold=void 0,this._host.requestUpdate()}_lose(e){e.over=!0,e.value=void 0,delete e.draft,delete e.invalid}get busy(){return this._pending.length>0}get _attributes(){return Zi(this._host.entity("peqBoost"))?.attributes}get _reported(){return Jn(this._attributes)}get _limits(){return Zn(this._attributes?.limits)}_requested(){let e=this._reported;return e&&this._pending.reduce(ke,e)}_shown(){let e=this._requested(),t=this._hold;return e&&t&&!t.over&&t.value!==void 0?ke(e,this._edit(e,{[t.field]:t.value})):e}_edit(e,t){return{slot:e.slot,channel:this._chosenChannel(e),number:this._number,changes:t}}_chosenChannel(e){let t=this._attributes?.channels==="separate";return this._channel??=t?"left":"both",this._channel==="both"&&!st(e)&&(this._channel="left"),this._channel}get isKnown(){return this._reported!==void 0}reason(){return this.cause()??(this.locked?a.unconfirmed:void 0)}cause(){let{isLive:e,entity:t,has:n}=this._host;return e()?(n("controlState")?t("controlState")?.state==="available":t("power")?.state==="on")?w(t("outputMode")?.state,"dac")?a.peqEditor.dacMode:this._attributes&&!this._limits?a.peqEditor.outdated:this._reported?void 0:a.peqEditor.unknown:Xe(t,this._host.hass())??a.notice.unavailable:a.notice.disconnected}check(){let{_hold:e,_aim:t}=this;t&&!t.over&&!this._isCurrent(t)&&(t.over=!0),e&&!e.over&&!this._isCurrent(e)&&(this._lose(e),this._host.requestUpdate())}_isCurrent(e){let t=this._reported;return this.reason()===void 0&&!!t&&this._isExpected(e,t)}_isExpected(e,t){if(e.base.slot!==t.slot||e.limits!==JSON.stringify(this._limits)||e.profile!==this._profileIn(t.slot))return!1;let{channel:n}=e;if(this._chosenChannel(t)!==n)return!1;let i=e.base;for(let s=0;;s++){if((n==="right"||this._isSame(i.left,t.left))&&(n==="left"||this._isSame(i.right,t.right)))return e.base=t,e.own.splice(0,s),!0;let o=e.own[s];if(!o)return!1;i=ke(i,o)}}_profileIn(e){let{names:t,profiles:n}=this._attributes??{},i=typeof t=="object"&&t!==null&&Object.hasOwn(t,e);return JSON.stringify([i?t[e]:null,n])}_isSame(e,t){return Gt(e[this._number],t[this._number])}_take(e,t={}){clearTimeout(this._timer);let n=this._takeNow();if(!n){this._hold=void 0;return}return this._message=void 0,this._hold={...n,field:e,typing:!1,...t},this._hold}_takeNow(){let e=this._reported;if(!(!e||this.reason()!==void 0))return{channel:this._chosenChannel(e),base:e,limits:JSON.stringify(this._limits),profile:this._profileIn(e.slot),own:[...this._pending],over:!1}}async _send(e){let t=this._requested(),n=this._limits,i=this._host.hass(),s=this._host.entity("peqBoost")?.entity_id;if(this._message=void 0,this._host.requestUpdate(),!t||!n||!i||s===void 0||this.reason()!==void 0)return;let o=this._edit(t,e),l=ke(t,o);if(this._isSame(t.left,l.left)&&this._isSame(t.right,l.right))return;if(!jt(t,l,n.maximumBoost)){this._message=this._refusal(n);return}let d=this._pending;d.push(o),this._hold?.own.push(o),this._aim?.own.push(o);let{slot:p,channel:f,number:h}=o;try{await i.callService("topping_control",h===0?"set_peq_preamp":"set_peq_filter",{slot:p,channel:f,...h>0&&{filter:h},...e},{entity_id:s})}catch(m){if(this._pending===d){let _=lt(m)??a.peqEditor.failed;this._message=_,le(i,m).then(v=>{v!==void 0&&this._message===_&&(this._message=v,this._host.requestUpdate())})}Jt(this._hold?.own,o),Jt(this._aim?.own,o)}finally{Jt(d,o),this._host.requestUpdate()}}_refusal(e){return $(a.peqEditor.refused,{maximum:this._db(e.maximumBoost)})}_db(e){return P(e,void 0,this._host.hass()?.locale)}_format(e,t){let n=this._limits?.[e].step??.1,i=(String(n).split(".")[1]??"").length,s=this._host.hass()?.locale;return E(t,i,Math.max(i,3),s,{useGrouping:!1})}_withUnit(e,t){let n=ni[e];return`${this._format(e,t)}${n&&` ${n}`}`}_invalid(e){let t=this._limits?.[e];return t&&$(a.peqEditor.invalid,{lowest:this._withUnit(e,t.min),highest:this._withUnit(e,t.max)})}_pressPointer(e,t){if(t.button>0)return;this._message=void 0,this._hold?.typing&&this._confirm(this._hold.field);let n=this._hold?.invalid?this._invalid(this._hold.field):this._message,i=this._take(e);this._press={pointer:t.pointerId,hold:i,changed:!1},this._message=n,window.addEventListener("pointerup",this._liftPointer)}_liftPointer=e=>{let t=this._press;if(t?.pointer!==e.pointerId)return;this._forgetPress();let{hold:n,changed:i}=t;if(n&&n===this._hold){if(i){this._releaseSlider(n.field);return}this._timer=setTimeout(()=>this._forget(n),Wi)}};_forget(e){this._hold===e&&(this._hold=void 0,this._host.requestUpdate())}_moveSlider(e,t){if(this.check(),this._press&&this._press.hold!==this._hold){this._host.requestUpdate();return}let n=this._limits?.[e],i=this._hold??this._take(e),s=this._requestedFilter()?.[e];if(this._host.requestUpdate(),!i||i.over||i.field!==e||!n||s===void 0)return;let o=Number(t.target.value);i.value=o===ii(e,n,s)?s:Yt(e,n,o/ot)}_releaseSlider(e){this.check();let t=this._hold;if(!t||t.typing){this._host.requestUpdate();return}if(this._press){this._press.changed||=this._press.hold===t&&t.field===e;return}let n=t.over?void 0:t.value;clearTimeout(this._timer),this._hold=void 0,this._host.requestUpdate(),n!==void 0&&t.field===e&&this._send({[e]:n})}_pressKey(e,t){let n={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10,Home:-1/0,End:1/0}[t.key];if(n===void 0||t.ctrlKey||t.metaKey||t.altKey)return;t.preventDefault(),this.check();let i=this._hold;if(this._press||t.repeat&&(!i||i.over))return;let o=i&&!i.over&&i.key!==void 0&&i.field===e?i:this._take(e),l=this._limits?.[e],d=o?.value??this._requestedFilter()?.[e];!o||!l||d===void 0||(o.key=t.key,o.value=Number.isFinite(n)?ei(e,l,d,n):n>0?l.max:l.min,this._host.requestUpdate())}_liftKey(e,t){this._hold?.key===t.key&&!this._press&&this._releaseSlider(e)}_leaveSlider(e){let t=this._hold;t?.field===e&&!t.typing&&(this.letGo(),t.key!==void 0&&(this._hold=void 0))}_enterNumber(e){let t=this._hold;t?.typing&&t.over&&t.field===e&&this._forget(t)}_type(e,t){this.check();let n=this._hold,i=n?.typing&&n.field===e?n:this._take(e,{typing:!0});i&&!i.over&&(i.draft=t.target.value,delete i.invalid,this._message=void 0),this._host.requestUpdate()}_pressInNumber(e,t){t.key==="Enter"&&!t.isComposing&&t.keyCode!==229?this._confirm(e):t.key==="Escape"&&(this._hold=void 0,this._host.requestUpdate())}_leaveNumber(e,t){let n=this._hold;n?.typing&&n.field===e&&document.hasFocus()&&!document.hidden&&queueMicrotask(()=>{let i=t.isConnected&&t.closest("dialog")?.open!==!1;n.over?this._forget(n):this._hold===n&&i&&this._confirm(e)})}_confirm(e){this.check();let t=this._hold,n=this._limits?.[e];if(!t||t.over||t.draft===void 0||t.field!==e||!n){this._forget(t);return}let i=Pn(t.draft,this._host.hass()?.locale),s=n.step>=1&&Math.abs(i??0)<1e3&&/[.,]\d{3}$/.test(t.draft.trim());if(i===void 0||i<n.min||i>n.max||s){t.invalid=!0,this._host.requestUpdate();return}this._hold=void 0,this._send({[e]:Ji(e,n,i)})}_chooseFilter(e){e!==this._number&&(this._drop(),this._aim=void 0,this._message=void 0,this._number=e)}_chooseChannel(e){this._drop(),this._aim=void 0,this._message=void 0,this._channel=e}_takeAim=e=>{let t=e.currentTarget,n=e.type==="keydown"&&!!this._aim&&t.querySelector("select")!==null;(Yi(t)??n)||(this._aim=this._takeNow())};_sendChoice(e){this.check();let t=this._aim;this._aim=void 0,t?.over?this._host.requestUpdate():this._send(e)}_filterOf(e){return e&&e[this._chosenChannel(e)==="right"?"right":"left"][this._number]}_requestedFilter(){return this._filterOf(this._requested())}_isPending(e,t){return this._pending.some(({slot:n,channel:i,number:s,changes:o})=>n===t.slot&&s===this._number&&(i==="both"||this._channel==="both"||i===this._channel)&&(e in o||e==="gain"&&"type"in o))}render(e=!0){this.check();let t=this._shown(),n=this._limits,i=this.reason();return c`<div class="editor">
            ${t?this._renderCurve(t):u}
            ${t&&n?c`${this._renderChannels(t)} ${this._renderFilters(t)}
                  ${this._renderFilter(t,n,i===void 0)}
                  ${this._renderBoost(t,n)}`:u}
            ${this.renderStatus(i!==void 0&&(e||!this._isNotice(i))?i:void 0)}
        </div>`}_isNotice(e){return![a.peqEditor.dacMode,a.peqEditor.outdated,a.peqEditor.unknown].includes(e)}renderStatus(e){let t=e??this._message??(this.busy?a.unconfirmed:void 0);return c`<div class="editor-status" role="status" aria-live="polite">
            ${t?c`<p>${t}</p>`:u}
        </div>`}_renderCurve(e){let t=this._chosenChannel(e)==="right",[n,i]=t?[e.right,e.left]:[e.left,e.right],[s,o]=[Kt(n),Kt(i)];if(!s||!o)return u;let l=n.flatMap((d,p)=>p>0&&d.frequency!==void 0&&(d.enabled||p===this._number)?[{name:String(p),frequency:d.frequency,level:Bt(s,d.frequency),chosen:p===this._number,choose:()=>this._chooseFilter(p)}]:[]);return nt({channels:st(e)?[s]:[s,o],off:this._host.entity("peqControl")?.state==="off",locale:this._host.hass()?.locale,marks:l})}_renderChannels(e){let t=this._chosenChannel(e),n=st(e),i=[["both","L+R",a.peqEditor.both],["left","L",a.left],["right","R",a.right]];return c`<div class="group channel">
            <div class="label" aria-hidden="true">${a.peqEditor.channel}</div>
            <div
                class="segments"
                style="--columns: 3"
                role="group"
                aria-label=${a.peqEditor.channel}
            >
                ${i.map(([s,o,l])=>c`<button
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
        </div>`}_nameOf(e){return e===0?a.peqEditor.preamp:$(a.peqEditor.filterName,{number:this._format("frequency",e)})}_renderFilters(e){let t=e[this._chosenChannel(e)==="right"?"right":"left"],n=this._host.hass()?.locale;return c`<div class="group">
            <div class="label" aria-hidden="true">${a.peqEditor.filters}</div>
            <div class="filters" role="group" aria-label=${a.peqEditor.filters}>
                ${t.map((i,s)=>{let{type:o,enabled:l}=i,d=[this._nameOf(s),s===0?"":o?a.peqEditor.types[o]:a.unknown,l===void 0?a.unknown:l?a.on:a.off].filter(Boolean);return c`<button
                        type="button"
                        class="${s===0?"preamp":""} ${l?"":"is-off"}"
                        aria-label=${d.join(", ")}
                        aria-pressed=${s===this._number?"true":"false"}
                        @click=${()=>this._chooseFilter(s)}
                    >
                        ${s===0?c`<span>${a.peqEditor.preamp}</span>`:c`<span>${E(s,0,0,n)}</span>
                                  <small>${o?ti[o]:"?"}</small>`}
                    </button>`})}
            </div>
        </div>`}_renderFilter(e,t,n){let i=this._filterOf(e);if(!i)return u;let s=this._nameOf(this._number),o=this._isPending("enabled",e),l=i.enabled,d=this._number===0?["gain"]:zt(i)?["frequency","gain","q"]:["frequency","q"];return c`<div class="panel stacked filter" role="group" aria-label=${s}>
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
            ${this._number>0?this._renderType(i,e,t,n):u}
            ${d.map(p=>this._renderValue(p,i[p],e,t,n))}
        </div>`}_renderType(e,t,n,i){let{type:s}=e,o=s&&!n.types.includes(s)?[...n.types,s]:n.types;return c`<div
            class="value"
            @focusin=${this._takeAim}
            @pointerdown=${this._takeAim}
            @keydown=${this._takeAim}
        >
            <span class="panel-label" aria-hidden="true">${a.peqEditor.type}</span>
            ${this._host.renderList("filterType",a.peqEditor.type,o.map(l=>[l,`${ti[l]} – ${a.peqEditor.types[l]}`]),s,i,this._isPending("type",t),l=>{n.types.includes(l)&&this._sendChoice({type:l})})}
        </div>`}_renderValue(e,t,n,i,s){let o=i[e],l=this._hold?.field===e&&!this._hold.over?this._hold:void 0,d=e==="q"?"Q":a.peqEditor[e],p=ni[e],f=this._isPending(e,n)?"true":"false",h=!s||t===void 0,m=l?.draft??(t===void 0?"":this._format(e,t)),_=t===void 0?a.unknown:this._withUnit(e,t),v=t===void 0?0:ii(e,o,t);return c`<div class="value ${e}">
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
                        .value=${S(m)}
                        ?disabled=${h}
                        @focus=${()=>this._enterNumber(e)}
                        @input=${b=>this._type(e,b)}
                        @keydown=${b=>this._pressInNumber(e,b)}
                        @blur=${b=>this._leaveNumber(e,b.target)}
                    />
                    <span class="unit" aria-hidden="true">${p}</span>
                </span>
                <input
                    type="range"
                    class="track"
                    style="--share: ${v/ot}"
                    aria-label=${d}
                    aria-valuetext=${_}
                    aria-busy=${f}
                    min="0"
                    max=${ot}
                    step="1"
                    .value=${S(String(v))}
                    ?disabled=${h}
                    @pointerdown=${b=>this._pressPointer(e,b)}
                    @keydown=${b=>this._pressKey(e,b)}
                    @keyup=${b=>this._liftKey(e,b)}
                    @blur=${()=>this._leaveSlider(e)}
                    @input=${b=>this._moveSlider(e,b)}
                    @change=${()=>this._releaseSlider(e)}
                    @pointercancel=${this._losePointer.bind(this)}
                    @touchcancel=${this._losePointer.bind(this)}
                />
            </div>
            ${l?.invalid?c`<p class="subtitle invalid" role="alert">
                      ${this._invalid(e)}
                  </p>`:u}`}_renderBoost(e,t){let n=Xn(e),i=this._requested(),s=this._hold?.value!==void 0&&!this._hold.over&&i!==void 0&&!jt(i,e,t.maximumBoost);return c`<div class="boost ${s?"refused":""}">
            <p class="subtitle">
                ${$(a.peqEditor.boost,{boost:n===void 0?a.unknown:this._db(n),maximum:this._db(t.maximumBoost)})}
            </p>
            <div aria-live="polite">
                ${s?c`<p class="refusal">${this._refusal(t)}</p>`:u}
            </div>
        </div>`}};function Yi(r){try{return r.querySelector("select:open")!==null}catch{return}}function ii(r,e,t){return Math.round(Wt(r,e,t)*ot)}function Ji(r,e,t){return Yt(r,e,Wt(r,e,t))}function Jt(r,e){let t=r?.indexOf(e)??-1;t>=0&&r?.splice(t,1)}function Zi(r){return r?.state==="unknown"?r:y(r)}function lt(r){let e=typeof r=="object"&&r!==null?r.message:void 0;return typeof e=="string"&&e.trim()?e:void 0}async function le(r,e){let{translation_domain:t,translation_key:n,translation_placeholders:i}=typeof e=="object"&&e!==null?e:{};if(typeof t=="string"&&typeof n=="string")try{let o=(await r?.loadBackendTranslation?.("exceptions",t))?.(`component.${t}.exceptions.${n}.message`,i??{});if(o)return o}catch{}return lt(e)}var ri=Ct`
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

    /* The PEQ profiles */

    .profiles {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
        margin-top: -6px;
    }

    .profiles p {
        margin: 0;
        overflow-wrap: anywhere;
    }

    .profiles:focus,
    .profile-form:focus {
        outline: none;
    }

    :is(.profiles, .profile-form):focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 4px;
    }

    .profiles .pills {
        flex: none;
    }

    .profiles .pills button[aria-expanded="true"] {
        background: var(--tint);
        opacity: 1;
    }

    .panel.profile-form {
        gap: 12px;
        padding: 12px;
    }

    .profile-form > .filter-name {
        overflow-wrap: anywhere;
    }

    .profile-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .entry {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        min-height: 38px;
        margin: 0;
        padding: 8px 12px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--card-background-color, #fff);
        color: var(--text);
        font: inherit;
        /* Safari on a phone zooms into a field with smaller letters. */
        font-size: 16px;
        cursor: text;
        touch-action: auto;
    }

    textarea.entry {
        resize: vertical;
        font-family: var(--ha-font-family-code, monospace);
        font-size: 13px;
        white-space: pre;
    }

    .entry:read-only {
        color: var(--text-secondary);
    }

    .entry:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    .profile-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .profile-button {
        min-height: 38px;
        padding: 6px 16px;
        border-radius: 10px;
        background: color-mix(in srgb, var(--text) 9%, transparent);
        font-weight: 500;
    }

    .profile-button.main {
        background: var(--accent);
        color: var(--on-accent);
    }

    .profile-status:not(:has(p)) {
        margin-top: -10px;
    }

    .profile-status p {
        padding: 8px 12px;
        border-inline-start: 4px solid var(--accent);
        font-size: 13px;
        line-height: 18px;
    }

    .profile-status .uncertain {
        margin-bottom: 8px;
        border-color: var(--warning);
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
`;var k=[...Qe,"samplingRate","enabledInputs","enabledOutputs"],si=[{role:"buttonAControl",name:"A",functionRole:"buttonAFunction"},{role:"buttonBControl",name:"B",functionRole:"buttonBFunction"},{role:"sceneC1Control",name:"C1"},{role:"sceneC2Control",name:"C2"}],de=si.flatMap(r=>"functionRole"in r?[r.role,r.functionRole]:[r.role]),C=class extends et{static styles=ri;roles=k;_crossfeedKind="cPresets";_wantedCrossfeed;_running;_wantedChoices={};_findEntities(){let e=this._ids;super._findEntities(),this._ids!==e&&(this._wantedChoices={})}setConfig(e){let t=this._config?.device_id;super.setConfig(e),e.device_id!==t&&(this._running=void 0)}_has(e){return this._ids[e]!==void 0}get _power(){return(Y(this._entity("powerControl"))??y(this._entity("power")))?.state}contentClass(){return`content${this._power==="on"?"":" off"}`}_value(e){return y(this._entity(e))?.state}_enabled(e){return L(this._entity(e),"enabled")}_offered(e,t,n){let i=this._enabled(t);return i?e.filter(s=>i.includes(It(s))||s===n):e}_stream(){let e=this._power;if(e!=="on")return e==="off"?a.powerOff:a.offline;let t=re(this._value("samplingRate")),n=this._value("input")===void 0?"inputControl":"input",i=this._value(n);return[i===void 0?void 0:this._format(n,i),t===void 0?void 0:`${E(t,0,2,this.hass?.locale)} kHz`].filter(Boolean).join(" · ")||a.on}_renderHeader(e){return c`<div class="header">
            <div class="badge" aria-hidden="true"><ha-icon icon="mdi:audio-video"></ha-icon></div>
            <div class="titles">
                <h2 class="name">${e}</h2>
                <div class="status"><span class="dot" aria-hidden="true"></span>${this._stream()}</div>
            </div>
            ${this._renderRoundButton("powerControl",this._power,a.power,"mdi:power")}
        </div>`}_renderTitle(e){return c`<h2 class="name title">${e}</h2>`}_renderMuteButton(){let e=this._volumeView().muteState,t=e==="on"?"mdi:volume-off":"mdi:volume-high",n=e==="on"||e==="off"?a.mute:a.muteUnknown;return this._renderRoundButton("muteControl",e,n,t)}_renderRoundButton(e,t,n,i){if(!this._has(e))return u;let s=Y(this._entity(e));return c`<button
            type="button"
            class="round ${e}"
            aria-label=${n}
            title=${x(s)?a.unconfirmed:n}
            aria-pressed=${t==="on"?"true":t==="off"?"false":u}
            aria-busy=${x(s)?"true":"false"}
            ?disabled=${!s}
            @click=${()=>this._toggle(e)}
        >
            <ha-icon icon=${i} aria-hidden="true"></ha-icon>
        </button>`}_renderLevel(){let{pending:e,mute:t}=this._volumeView(),n=e||x(t);return c`<span
            class="level"
            aria-live=${this._drag?"off":"polite"}
            aria-busy=${n?"true":"false"}
            title=${n?a.unconfirmed:u}
            >${this._levelText()}</span
        >`}_levelText(){let{level:e,muted:t}=this._volumeView();return t?c`${a.muted} <span class="muted-level">${e}</span>`:this._muteUnknown?c`${e} <span class="muted-level">${a.muteUnknown}</span>`:e}get _muteUnknown(){let{muteState:e}=this._volumeView();return this._power==="on"&&e!==void 0&&!/^(on|off)$/.test(e)}_renderBar(){let{range:e,shown:t,level:n,pending:i}=this._volumeView();return c`<div
            class="bar ${e?"":"fixed"}"
            style="--share: ${this._share()}"
            aria-busy=${i?"true":"false"}
        >
            ${this._renderLevel()}
            ${e&&t!==void 0?c`<div class="fill" aria-hidden="true"><span>${this._levelText()}</span></div>
                      ${this._renderRange(e,t,n,i)}`:u}
        </div>`}_renderSteps(){return c`<div class="steps">
            ${this._renderStep(-1)} ${this._renderMuteButton()} ${this._renderStep(1)}
        </div>`}_renderStep(e){if(!this._has("volumeControl"))return u;let{range:t,shown:n}=this._volumeView(),i=e>0?"plus":"minus",s=e>0?a.volumeUp:a.volumeDown,o=t&&n!==void 0&&se(t,n,e)!==void 0;return c`<button
            type="button"
            class="round ${i}"
            aria-label=${s}
            title=${s}
            ?disabled=${!t}
            aria-disabled=${o?"false":"true"}
            @click=${()=>this._stepVolume(e)}
        >
            <ha-icon icon="mdi:${i}" aria-hidden="true"></ha-icon>
        </button>`}_share(){let{range:e,shown:t}=this._volumeView(),n=this._drag?.top??Math.max(e?.ceiling??-1/0,t??-1/0);return e&&t!==void 0&&n>e.min?(t-e.min)/(n-e.min):0}_route(e){let t=`${e}Control`,n=this._entity(t),i=Ce(n),s=i?n?.state:this._value(e)??n?.state,o=s!==void 0&&!["unavailable","unknown"].includes(s),l=i??this._enabled(e==="input"?"enabledInputs":"enabledOutputs")??[],d=o&&!l.includes(s)?[...l,s]:l;return{role:t,control:n,shown:d,active:s,usable:i!==void 0}}_routes(e){let{role:t,control:n,shown:i,active:s,usable:o}=this._route(e);return i.map(l=>({label:this._format(t,l),icon:Bn(e,l),active:l===s,pending:l===s&&x(n),usable:o,choose:()=>{this._selectOption(t,l)}}))}_renderRouteLists(){let e=(t,n)=>c`<div class="group ${t}">
                <div class="label" aria-hidden="true">${n}</div>
                ${this._renderRouteList(t,n)}
            </div>`;return c`<div class="routes">
            ${e("input",a.input)} ${e("output",a.output)}
        </div>`}_renderRouteList(e,t){let{role:n,control:i,shown:s,active:o,usable:l}=this._route(e);return this._renderList(e,t,s.map(d=>[d,this._format(n,d)]),o,l,x(i),d=>{this._selectOption(n,d)})}_optionChoices(e){let t=this._entity(e);return(Ce(t)??[]).map(n=>({label:this._format(e,n),active:n===t?.state,pending:n===t?.state&&x(t),usable:!0,choose:()=>{this._selectOption(e,n)}}))}_renderChoices(e,t,n,i=""){let s=n.length>4?Math.ceil(n.length/2):n.length||1;return c`<div
            class="${e} ${i} ${s>3?"tight":""}"
            style="--columns: ${s}"
            role="group"
            aria-label=${t}
        >
            ${n.length===0?c`<span class="empty">${a.unavailable}</span>`:Ke(n,({label:o})=>o,o=>c`<button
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
        </div>`}_renderSwitch(e,t){let n=this._entity(e);if(n?.state==="unknown"){let s=(o,l)=>({label:l,active:!1,pending:x(n),usable:!0,choose:()=>{this._call(e,o)}});return this._renderChoices("segments",`${t}: ${a.unknown}`,[s("turn_off",a.off),s("turn_on",a.on)],`small ${e}`)}let i=Y(n);return Se(e,t,i?.state==="on",i,()=>this._toggle(e))}_renderList(e,t,n,i,s,o,l){let d=n.some(([p])=>p===i);return c`<select
            id=${e}
            aria-label=${t}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:u}
            ?disabled=${!s}
            @keydown=${Gn}
            @change=${p=>{l(p.currentTarget.value),this.requestUpdate()}}
        >
            ${d?u:c`<option value="" disabled .selected=${S(!0)}>
                      ${s?a.unknown:a.unavailable}
                  </option>`}
            ${n.map(([p,f])=>c`<option value=${p} .selected=${S(p===i)}>
                        ${f}
                    </option>`)}
        </select>`}_renderEntityList(e,t,n,i=s=>this._format(e,s)){let s=this._entity(e),o=L(s,"options"),l=s!==void 0&&s.state!=="unavailable"&&o!==void 0,d=y(s)?.state,p=l?this._offered(o,n,d):[];return this._renderList(e,t,p.map(f=>[f,i(f)]),d,l,x(s),f=>{d===void 0&&o?.includes(f)?this._call(e,"select_option",{option:f}):this._selectOption(e,f)})}_renderPeqList(e){return this._renderEntityList("peqSlotControl",e,"enabledPeqSlots",t=>this._slotName(t))}_slotName(e){let t=this._config?.peq_names?.[e]?.trim()||this._profileName(e);return t?$(a.peqName,{name:t,slot:e}):this._format("peqSlotControl",e)}_profileName(e){let t=this._entity("peqBoost")?.attributes.names,n=typeof t=="object"&&t!==null&&Object.hasOwn(t,e)?t[e]:void 0;return typeof n=="string"?n.trim():void 0}_renderProfile(){let e=this._has("peqSlotControl"),t=this._has("peqControl");return e||t?c`<div class="field">
                  <div class="field-head">
                      <span>${e?a.peqProfile:a.peq}</span>
                      ${t?this._renderSwitch("peqControl",a.peq):u}
                  </div>
                  ${e?this._renderPeqList(a.peqProfile):u}
              </div>`:u}_renderChips(){let e=[this._renderGainChip(),this._renderCrossfeedChip()];return e.some(t=>t!==u)?c`<div class="chips">${e}</div>`:u}_renderGainChip(){let e=this._value("gainControl");return this._has("gainControl")?this._renderChip("gain","mdi:lightning-bolt",a.highGain,w(e??this._value("gain"),"high"),e!==void 0,x(this._entity("gainControl")),()=>this._toggleGain()):u}_renderCrossfeedChip(){let e=this._value("crossfeedTypeControl");return this._has("crossfeedTypeControl")?this._renderChip("crossfeed","mdi:headphones-settings",a.crossfeed,e!==void 0&&!w(e,"off"),e!==void 0,this._crossfeedPending,()=>this._toggleCrossfeed()):u}_renderChip(e,t,n,i,s,o,l){return c`<button
            type="button"
            class="chip ${e}"
            aria-pressed=${i?"true":"false"}
            aria-busy=${o?"true":"false"}
            title=${o?a.unconfirmed:u}
            ?disabled=${!s}
            @click=${l}
        >
            <ha-icon icon=${t} aria-hidden="true"></ha-icon>${n}
        </button>`}_renderCurve(e=!1){let t=this._entity("peqBoost")?.attributes,n=Ee(t?.left),i=Ee(t?.right);if(!n||!i)return u;let s=this._entity("peqControl")?.state==="off",l=s?[{gain:0,filters:[]}]:Kn(n,i)?[n]:[n,i];return nt({channels:l,off:s,tall:e,locale:this.hass?.locale})}levelByDefault=!0;_levelSource(){let e=this.hass?.connection,t=this._ids.input,n=this._entity("input")?.state;return e&&t&&this._isLive()&&(this._config?.input_level??this.levelByDefault)?{connection:e,entityId:t,isAvailable:n!==void 0&&n!=="unavailable",locale:this.hass?.locale}:void 0}_createEditor(){return new at(this._editorHost())}_editorHost(){return{hass:()=>this.hass,isLive:()=>this._isLive(),entity:e=>this._entity(e),has:e=>this._has(e),requestUpdate:()=>(this.requestUpdate(),this.updateComplete),renderList:(...e)=>this._renderList(...e)}}_renderFilterList(){return this._renderEntityList("filterControl",a.filter,"enabledFilters")}_crossfeed(){let e=this._value("crossfeedTypeControl");if(w(e,"off"))return"Off";let t=oe.filter(({kind:n})=>w(e,n));return this._crossfeedKind=t[0]?.kind??this._crossfeedKind,t.find(({role:n,value:i})=>w(this._value(n),i))?.name}get _crossfeedPending(){return this._wantedCrossfeed!==void 0||["crossfeedTypeControl","crossfeedCControl","crossfeedSControl"].some(e=>x(this._entity(e)))}_renderCrossfeedList(){let e=this._wantedCrossfeed??this._crossfeed(),t=this._enabled("enabledCrossfeed"),n=this._entity("crossfeedTypeControl"),i=y(n)!==void 0,s=ie(L(n,"options"),"off"),o=s===void 0?[]:[["Off",this._format("crossfeedTypeControl",s)]];for(let{name:l,role:d,value:p}of oe){let f=this._presetOption(d,p);f!==void 0&&(!t||t.includes(l)||l===e)&&o.push([l,this._format(d,f)])}return this._renderList("crossfeed",a.crossfeed,i?o:[],e,i,this._crossfeedPending,l=>{this._chooseCrossfeed(l)})}_presetOption(e,t){return ie(oi(this._entity(e),"options"),t)}async _chooseCrossfeed(e){let t=this._wantedCrossfeed??this._crossfeed(),n=y(this._entity("crossfeedTypeControl")),i=oe.find(h=>h.name===e),s=ie(L(n,"options"),i?.kind??"off");if(e===t||s===void 0||!i&&e!=="Off")return;let o=this._wantedCrossfeed!==void 0,l=this._ids;this._wantedCrossfeed=e,this.requestUpdate();let d=!0;(n?.state!==s||o)&&(d=await this._call("crossfeedTypeControl","select_option",{option:s}));let p=this._wantedCrossfeed===e&&this._ids===l&&this._isLive(),f=i&&this._presetOption(i.role,i.value);d&&i&&f!==void 0&&p&&await this._call(i.role,"select_option",{option:f}),this._wantedCrossfeed===e&&(this._wantedCrossfeed=void 0),this.requestUpdate()}_kind(){let e=this._enabled("enabledCrossfeed"),t=oe.filter(({name:n})=>e?.includes(n)).map(({kind:n})=>n);return t.includes(this._crossfeedKind)?this._crossfeedKind:t[0]??this._crossfeedKind}_toggleCrossfeed(){let e=this._value("crossfeedTypeControl");this._crossfeed(),this._wantedCrossfeed=void 0,this._selectValue("crossfeedTypeControl",w(e,"off")?this._kind():"off")}_renderActions(e=!0){let t=si.filter(({role:n})=>this._has(n));return t.length===0?u:c`<div class="group actions">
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
            ?disabled=${!Xt(this._entity(e.role))}
            @click=${()=>{this._press(e)}}
        >
            <span class="key-name">${e.name}</span>
            <span class="key-label">${this._actionLabel(e)}</span>
        </button>`}_actionLabel(e){if(!("functionRole"in e))return a.actions.scene;let t=this._value(e.functionRole);return t===void 0?u:this._format(e.functionRole,t)}_actionsNote(e){if(this._running)return"functionRole"in this._running.action?a.actions.pressing:a.actions.recalling;if(this._value("controlState")==="available"){if(w(this._entity("outputMode")?.state,"dac"))return a.actions.dacMode;let t=e.filter(({role:n})=>!Xt(this._entity(n)));if(t.length>0&&t.every(n=>"functionRole"in n))return a.actions.unknownFunction}return a.actions.hint}async _press(e){if(this._running||!Xt(this._entity(e.role)))return;let t=this._running={action:e};this.requestUpdate(),await this._call(e.role,"press"),this._running===t&&(this._running=void 0),this.requestUpdate()}_toggleGain(){this._selectValue("gainControl",w(this._value("gainControl"),"high")?"low":"high")}_renderChoiceGroup(e,t=a.choiceGroups[e]){let n=this._isLive()?this._entity(e):void 0,i=this._wantedChoices[e]??L(n,"enabled"),s=L(n,"choices")??[],o=i!==void 0&&this._choicesUsable,l=this._present(e),d=s.map(p=>{let f=i?.includes(p)??!1,h=f&&p===l;return{label:p,active:f,pending:this._wantedChoices[e]!==void 0,usable:o&&!h,...h?{title:a.choiceInUse,icon:"mdi:check"}:{},choose:()=>{this._setChoice(e,p,!f)}}});return c`<div class="choice-group ${e}">
            <div class="label" aria-hidden="true">${t}</div>
            ${this._renderChoices("pills",t,d)}
        </div>`}get _choicesUsable(){return!this._has("controlState")||this._value("controlState")==="available"}_present(e){let t={enabledInputs:"input",enabledOutputs:"output",enabledPeqSlots:"peqSlotControl",enabledFilters:"filterControl",enabledCrossfeed:"crossfeedTypeControl"};if(e==="enabledCrossfeed"){let i=this._crossfeed();return oe.some(s=>s.name===i)?i:void 0}let n=this._value(t[e]);return n===void 0?void 0:It(n)}async _setChoice(e,t,n){let i=this._isLive()?this._entity(e):void 0,s=this._wantedChoices[e]??L(i,"enabled"),o=L(i,"choices"),l=this._ids[e],d=!n&&t===this._present(e);if(!s||!o||l===void 0||d||!this._choicesUsable)return;let p=this._wantedChoices,f=o.filter(h=>h===t?n:s.includes(h));p[e]=f,this._onAction(),this.requestUpdate();try{await this.hass?.callService("topping_control","set_enabled_choices",{choices:f},{entity_id:l})}catch(h){this._ids[e]===l&&this._onRefusal(h,e)}p[e]===f&&delete p[e],this.requestUpdate()}};function Xt(r){return r!==void 0&&r.state!=="unavailable"}function Se(r,e,t,n,i,s=x(n)){return c`<button
        type="button"
        role="switch"
        class="switch ${r}"
        aria-label=${e}
        title=${s?a.unconfirmed:e}
        aria-checked=${t?"true":"false"}
        aria-busy=${s?"true":"false"}
        ?disabled=${!n}
        @click=${i}
    >
        <span class="knob"></span>
    </button>`}function L(r,e){return r?.state==="unavailable"?void 0:oi(r,e)}function oi(r,e){let t=r?.attributes[e];return Array.isArray(t)&&t.every(n=>typeof n=="string")?t:void 0}function B({peq_names:r}){if(r!==void 0){if(typeof r!="object"||r===null||Array.isArray(r))throw new Error("The card option peq_names must list names by slot, such as EQ1");for(let[e,t]of Object.entries(r)){if(!Ye.includes(e))throw new Error(`The card option peq_names has the unknown slot ${e}`);if(t!==void 0&&typeof t!="string")throw new Error(`The name of ${e} in the card option peq_names must be text`)}}}function dt({input_level:r}){if(r!==void 0&&typeof r!="boolean")throw new Error("The card option input_level must be true or false")}function ct(r,e){let[t,n,...i]=r.schema;return{...r,schema:[t,n,{name:"input_level",default:e,selector:{boolean:{}}},...i].filter(o=>o!==void 0)}}function D(r){return{schema:[...r.schema,{name:"peq_names",type:"expandable",title:a.peqNames,schema:Ye.map(e=>({name:e,selector:{text:{}}}))}],computeLabel:e=>Ye.includes(e.name)?e.name:r.computeLabel(e)}}var ut=class extends C{roles=[...k.filter(e=>!/^(volume|mute|input|output(Control)?$|enabled)/.test(e)),...de];getCardSize(){return 4}getGridOptions(){return{columns:12,min_columns:6}}defaultName(){return a.actions.title}renderContent(e){return c`${this._renderTitle(e)} ${this._renderActions(!1)}`}};var Re=240,ai=Re/2,qe=92,Ae=135,Pe=270,li=46,ce=class extends C{_turn;disconnectedCallback(){super.disconnectedCallback(),this._endTurn()}updated(e){super.updated(e),this._turn&&!this._drag&&this._endTurn()}_renderDial(){let{range:e,shown:t,level:n,muted:i,pending:s,mute:o}=this._volumeView(),l=e&&(this._drag?.top??Math.max(e.ceiling,t??e.min)),d=this._share(),[p,f]=Oe(Ae+d*Pe,qe),h=s||x(o),m=q`
            ${Array.from({length:li},(v,b)=>{let R=b/(li-1),[z,Le]=Oe(Ae+R*Pe,108),[wt,fe]=Oe(Ae+R*Pe,b%5?112:116),g=e!==void 0&&R<=d;return q`<line class=${g?"tick lit":"tick"}
                    x1=${z} y1=${Le} x2=${wt} y2=${fe}></line>`})}
            <path class="arc" d=${di}></path>
            ${d>0?q`<path class="arc value" d=${di} pathLength="100"
                      stroke-dasharray="${d*100} 200"></path>`:u}
            ${e?q`<circle class="handle" cx=${p} cy=${f} r="11"></circle>`:u}`,_=c`<svg viewBox="0 0 ${Re} ${Re}" aria-hidden="true">${m}</svg>
            ${e?c`<div
                      class="grip"
                      style="--x: ${p/Re}; --y: ${f/Re}"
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
                      ${_}
                  </div>`:_}
            <div class="readout">
                <div
                    class="level ${i||t===void 0?"words":""}"
                    aria-live=${this._drag?"off":"polite"}
                    aria-busy=${h?"true":"false"}
                    title=${h?a.unconfirmed:u}
                >
                    ${i?a.muted:n}
                </div>
                <div class="caption">
                    ${i?c`<span class="muted-level">${n}</span>`:this._muteUnknown?c`<span class="muted-level">${a.muteUnknown}</span>`:a.volume}
                </div>
            </div>
        </div>`}_startTurn(e){let{range:t,shown:n}=this._volumeView(),i=this._angleOf(e);if(this._turn||!t||n===void 0||i===void 0||e.button>0)return;e.preventDefault(),e.currentTarget.closest(".slider")?.focus();let s=Math.max(t.ceiling,n),o=s>t.min?(n-t.min)/(s-t.min):0;this._turn={pointer:e.pointerId,angle:i,position:o},this._takeHold(),this._drag={value:n,top:s,range:t,start:this._drag?.start??n},window.addEventListener("pointermove",this._moveTurn),window.addEventListener("pointerup",this._finishTurn),window.addEventListener("pointercancel",this._abortTurn),window.addEventListener("pointerdown",this._abortTurn,{capture:!0}),window.addEventListener("blur",this._dropTurn)}_moveTurn=e=>{let t=this._turn,n=this._drag;if(e.pointerId===t?.pointer&&e.buttons===0){this._dropTurn();return}let i=this._angleOf(e);if(!t||!n||e.pointerId!==t.pointer||i===void 0)return;let s=(i-t.angle+540)%360-180;if(Math.abs(s)>90)return;t.angle=i,t.position+=s/Pe;let{range:o,top:l}=n,d=Math.min(1,Math.max(0,t.position)),p=$e(o,o.min+d*(l-o.min)+o.step/2);this._drag={...n,value:p}};_finishTurn=e=>{e.pointerId===this._turn?.pointer&&(this._endTurn(),this._releaseVolume())};_abortTurn=e=>{e.pointerId===this._turn?.pointer&&this._dropTurn()};_dropTurn=()=>{this._endTurn(),this._forgetDrag()};_endTurn(){this._turn=void 0,window.removeEventListener("pointermove",this._moveTurn),window.removeEventListener("pointerup",this._finishTurn),window.removeEventListener("pointercancel",this._abortTurn),window.removeEventListener("pointerdown",this._abortTurn,{capture:!0}),window.removeEventListener("blur",this._dropTurn)}_angleOf(e){let t=this.renderRoot.querySelector(".dial svg")?.getBoundingClientRect();if(!t)return;let n=e.clientX-(t.left+t.width/2),i=e.clientY-(t.top+t.height/2);return Math.hypot(n,i)<t.width*.12?void 0:Math.atan2(i,n)*180/Math.PI}_turnByKey(e){let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key],{range:n,shown:i}=this._volumeView();if(t===void 0||e.ctrlKey||e.metaKey||e.altKey||(e.preventDefault(),this._turn||!n||i===void 0))return;if(!this._drag){if(e.repeat)return;this._takeHold()}let s=t>0?1:-1,o=i;for(let f=0;f<Math.abs(t);f++)o=se(n,o,s)??o;let l=this._drag?.range??n,d=this._drag?.top??Math.max(n.ceiling,i),p=this._drag?.start??i;this._drag={value:o,top:d,range:l,start:p}}_releaseTurnKey(e){!this._turn&&this._drag&&/^(Arrow|Page)/.test(e.key)&&this._releaseVolume()}_leaveDial(){!this._turn&&this._drag&&this._forgetDrag()}};function Oe(r,e){let t=r*Math.PI/180,n=i=>Math.round(i*100)/100;return[n(ai+e*Math.cos(t)),n(ai+e*Math.sin(t))]}var di=(()=>{let[r,e]=Oe(Ae,qe),[t,n]=Oe(Ae+Pe,qe);return`M${r} ${e}A${qe} ${qe} 0 1 1 ${t} ${n}`})();var pt=class extends ce{getCardSize(){return 9}getGridOptions(){return{columns:12,min_columns:6}}renderContent(e){return c`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
            ${this._renderRouteLists()}`}};var ue=class extends ce{_editor=this._createEditor();_editing=!1;_findEntities(){let e=this._ids.peqBoost;super._findEntities(),this._ids.peqBoost!==e&&(this._editor.reset(),this._dialog?.close())}disconnectedCallback(){super.disconnectedCallback(),this._dialog?.close(),this._closed()}get _dialog(){return this.shadowRoot?.querySelector("dialog")}async _openEditor(){this._editing=!0,this.requestUpdate(),await this.updateComplete;let e=this._dialog;e?.isConnected&&!e.open&&e.showModal()}_closed(){this._editing=!1,this._editor.letGo()}_renderEditorButton(){return c`<div class="panel stacked edit-peq">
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
        </dialog>`}};var ht=class extends ue{roles=[...k,...de,"peqControl","peqSlotControl","peqBoost","gainControl","filterControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledFilters","enabledPeqSlots","enabledCrossfeed"];static getConfigForm(){return D(super.getConfigForm())}checkConfig(e){B(e)}getCardSize(){return 22}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return c`${this._renderHeader(e)} ${this._renderDial()} ${this._renderSteps()}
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
                  </div>`:u].filter(s=>s!==u),i=[this._has("gainControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.gain}</span>
                      ${this._renderChoices("segments",a.gain,this._optionChoices("gainControl"),`gain ${w(t,"high")?"high":""}`)}
                  </div>`:u,this._has("crossfeedTypeControl")?c`<div class="panel stacked">
                      <span class="panel-label with-switch"
                          >${a.crossfeed}
                          ${Se("crossfeed",a.crossfeed,e!==void 0&&!w(e,"off"),e===void 0?void 0:this._entity("crossfeedTypeControl"),()=>this._toggleCrossfeed(),this._crossfeedPending)}</span
                      >
                      ${this._renderCrossfeedList()}
                  </div>`:u,this._has("filterControl")?c`<div class="panel stacked">
                      <span class="panel-label">${a.filter}</span>
                      ${this._renderFilterList()}
                  </div>`:u].filter(s=>s!==u);return n.length+i.length===0&&!this._has("peqBoost")?u:c`<div class="group sound">
                  <div class="label">${a.sound}</div>
                  ${n.length?c`<div class="panels two">${n}</div>`:u}
                  ${this._has("peqBoost")?this._renderEditorButton():u}
                  ${i.length?c`<div class="panels three">${i}</div>`:u}
              </div>`}};var ft=class extends C{roles=[...k,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];static getConfigForm(){return D(super.getConfigForm())}checkConfig(e){B(e)}getCardSize(){return 11}getGridOptions(){return{columns:12,min_columns:9}}renderContent(e){return c`${this._renderHeader(e)}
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
        </div>`}};var J=-60,Xi=30,er=500,ci=new WeakMap;async function tr(r,e,t){let n=ci.get(r)??new Map;ci.set(r,n);let i=n.get(e),s=i??nr(r,e,n);s.listeners.add(t);let o=()=>{s.listeners.delete(t),s.listeners.size===0&&n.get(e)===s&&s.close()};try{await s.opened}catch(l){throw o(),l}return i&&s.last!==void 0&&s.listeners.has(t)&&t.receive(s.last),o}function nr(r,e,t){let n=()=>{i.close(),[...i.listeners].forEach(s=>s.restart())},i={listeners:new Set,last:void 0,opened:r.subscribeMessage(s=>{i.last=s,i.listeners.forEach(o=>o.receive(s))},{type:"topping_control/subscribe_input_level",entity_id:e},{resubscribe:!1}),close:()=>{r.removeEventListener("ready",n),t.delete(e),i.opened.then(s=>s()).catch(()=>{})}};return r.addEventListener("ready",n),t.set(e,i),i}var V=class{_host;_source;_observer;_inView=!1;_running;_failed;_state;_reason;_frame;_frequencies=[];_request;_timer;_drawnAt=-1/0;constructor(e,t){this._host=e,this._source=t,e.addController(this)}hostConnected(){this._observer=new IntersectionObserver(e=>{this._inView=e.at(-1)?.isIntersecting??!1,this._follow()}),this._observer.observe(this._host),document.addEventListener("visibilitychange",this._follow)}hostDisconnected(){this._observer?.disconnect(),this._inView=!1,document.removeEventListener("visibilitychange",this._follow),this._stop()}hostUpdated(){this._follow(),this._draw()}_follow=()=>{let e=this._host.isConnected&&this._inView&&!document.hidden?this._source():void 0;if(!e){this._stop(),this._source()||(this._failed=void 0);return}ui(this._running,e)||ui(this._failed,e)&&this._failed?.isAvailable===e.isAvailable||(this._stop(),this._start(e))};async _start({connection:e,entityId:t,isAvailable:n}){let i={connection:e,entityId:t};this._running=i;try{let s=await tr(e,t,{receive:o=>{this._running===i&&this._receive(o)},restart:()=>{this._running===i&&(this._stop(),this._host.requestUpdate())}});this._running===i?this._unsubscribe=s:s()}catch{this._running===i&&(this._running=void 0,this._failed={...i,isAvailable:n},this._state=this._reason=void 0,this._host.requestUpdate())}}_unsubscribe;_stop(){this._running&&(this._running=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._frame=void 0,clearTimeout(this._timer),this._timer=void 0,this._request!==void 0&&(cancelAnimationFrame(this._request),this._request=void 0),this._state!==void 0&&this._show("waiting",void 0))}_receive(e){let{state:t,reason:n,...i}=e??{},s=t==="running"?rr(i):void 0;typeof t!="string"||t==="running"&&!s||(this._frame=s,s&&s.frequencies.join()!==this._frequencies.join()&&(this._frequencies=s.frequencies,this._host.requestUpdate()),this._show(t,typeof n=="string"?n:void 0),this._schedule())}_show(e,t){(e!==this._state||t!==this._reason)&&(this._state=e,this._reason=t,this._host.requestUpdate())}_schedule(){if(this._request!==void 0||this._timer!==void 0)return;let t=window.matchMedia("(prefers-reduced-motion: reduce)").matches?this._drawnAt+er-performance.now():0;t>0?this._timer=setTimeout(()=>{this._timer=void 0,this._requestFrame()},t):this._requestFrame()}_requestFrame(){this._request=requestAnimationFrame(()=>{this._request=void 0,this._drawnAt=performance.now(),this._draw()})}_draw(){let e=this._host.shadowRoot?.querySelector(".input-level");if(!e)return;let t=this._frame,n=this._source()?.locale,i=[t?.left,t?.right,...t?.bands??[]];e.querySelectorAll(".meter").forEach((s,o)=>{let l=i[o]??J;s.style.setProperty("--level",String((l-J)/-J))}),e.querySelectorAll(".meter-value").forEach((s,o)=>{let l=i[o];s.textContent=l===void 0?"":`${l<=J?"≤ ":""}${P(l,1,n)}`})}render(e){return!this._source()||this._state===void 0?u:c`<div class="group input-level ${this._isRunning?"":"idle"}">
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
                        ${[0,-20,-40,J].map(e=>c`<span style="--y: ${e/J}"
                                    >${E(e,0,0,this._source()?.locale)}</span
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
            </div>`)}_renderBands(){let e=this._source()?.locale,t=this._frequencies.length?this._frequencies:Array.from({length:Xi});return c`<div class="bands">
            ${t.map(n=>c`<div
                        class="meter"
                        title=${n===void 0?u:`${E(n,0,0,e)} Hz`}
                    >
                        <div></div>
                    </div>`)}
        </div>`}_renderNames(){let e=this._frequencies.length-1;return c`<div class="band-names">
            ${this._frequencies.map((t,n)=>n%6===0||n===e?c`<span style="--at: ${n/e}"
                          >${ir(t,this._source()?.locale)}</span
                      >`:u)}
        </div>`}_explain(){if(this._state===void 0&&(!this._source()||this._failed))return a.unavailable;if(this._state===void 0||this._state==="waiting")return a.inputLevel.waiting;switch(this._reason){case"fresh_connection":return a.inputLevel.freshConnection;case"no_data":return a.inputLevel.noData;case"standby":case"no_connection":return a.controlState[this._reason]??a.unavailable;default:return a.unavailable}}};function ui(r,e){return r?.connection===e.connection&&r.entityId===e.entityId}function ir(r,e){return r<1e3?E(r,0,0,e):`${E(r/1e3,0,r<1e4?1:0,e)}k`}function rr({left:r,right:e,bands:t,frequencies:n}){if(!(!mt(r)||!mt(e)||!Array.isArray(t)||!Array.isArray(n))&&!(t.length!==n.length||t.length<2||t.length>64)&&!(!t.every(mt)||!n.every(i=>mt(i)&&i>0)))return{left:en(r),right:en(e),bands:t.map(en),frequencies:n}}function mt(r){return typeof r=="number"&&Number.isFinite(r)}function en(r){return Math.min(0,Math.max(J,r))}var sr=1e5,or={new:"mdi:plus",load:"mdi:tray-arrow-down",rename:"mdi:pencil",export:"mdi:tray-arrow-up"},_t=class{_form;_running;_message;_uncertain=!1;_host;_editor;_root;constructor(e,t,n){this._host=e,this._editor=t,this._root=n}reset(){this._form=void 0,this._running=void 0,this._message=void 0,this._uncertain=!1,this._editor.locked=!1,this._host.requestUpdate()}_read(){let e=this._host.entity("peqBoost")?.attributes??{},{profiles:t,slot:n}=e,i=Z(e.limits);return{count:tn(t),maximum:tn(i.profiles),nameLength:tn(i.name_length),slot:typeof n=="string"?n:void 0,names:Z(e.names)}}_ownReason(e){let{count:t,maximum:n}=this._read();if(e==="rename"){let i=this._form;return i?.kind==="rename"&&this._nameOf(i.slot)!==i.oldName?a.peqProfiles.changed:void 0}return t===void 0||n===void 0?a.peqProfiles.countUnknown:t<n?void 0:$(a.peqProfiles.full,{maximum:E(n,0,0,this._host.hass()?.locale)})}_reason(e){return this._editor.cause()??this._ownReason(e)}_nameOf(e){let{names:t}=this._read(),n=e!==void 0&&Object.hasOwn(t,e)?t[e]:void 0;return typeof n=="string"?n:void 0}_canOpen(e){if(this._form||this._running)return!1;let{slot:t}=this._read();return e==="export"?this._host.isLive()&&this._editor.isKnown:this._reason(e)===void 0&&(e!=="rename"||this._nameOf(t)!==void 0)}async _open(e){if(!this._canOpen(e))return;let{slot:t}=this._read(),n=this._nameOf(t),i={kind:e,name:e==="rename"?n??"":"",content:"",...e!=="new"&&e!=="load"&&t!==void 0&&{slot:t},...n!==void 0&&{oldName:n}};this._form=i,this._message=void 0,await this._focus(e==="export"?".profile-form":".profile-name"),e==="export"&&await this._export(i)}_close(){let e=this._form?.kind;this._running||(this._form=void 0,this._message=void 0,this._uncertain=!1,this._focus(`.profile-${e}`))}async _focus(e){await this._host.requestUpdate();let t=s=>this._root()?.querySelector(s),n=t(e);(n&&!n.disabled?n:t(".profiles"))?.focus()}_canConfirm(e){return!this._running&&!this._uncertain&&!this._editor.busy&&this._reason(e.kind)===void 0&&e.name!==""&&(e.kind!=="load"||e.content!=="")&&(e.kind!=="rename"||e.name!==e.oldName)}async _confirm(){let e=this._form,t=this._host.hass(),n=this._host.entity("peqBoost")?.entity_id;if(!e||e.kind==="export"||!t||n===void 0||!this._canConfirm(e))return;let{kind:i,name:s,content:o,slot:l}=e;this._running=e,this._message=void 0,this._editor.lock(),this._host.requestUpdate();try{await(i==="rename"?t.callService("topping_control","rename_peq_profile",{slot:l,name:s},{entity_id:n}):t.callService("topping_control","add_peq_profile",{name:s,...i==="load"&&{text:o}},{entity_id:n}))}catch(d){let p=nn(d)?await le(t,d):void 0;this._running===e&&(this._uncertain=ar(d),this._message=p??a.peqProfiles.noAnswer,this._end());return}if(this._running===e){let d=this._root()?.querySelector(".profile-form"),{activeElement:p}=d?.getRootNode()??document,f=d?.contains(p)??!1;this._form=void 0,this._message=i==="rename"?a.peqProfiles.renamed:a.peqProfiles.added,this._end(),f&&await this._focus(`.profile-${i}`)}}_end(){this._running=void 0,this._editor.locked=!1,this._host.requestUpdate()}async _export(e){let t=this._host.hass(),n=this._host.entity("peqBoost")?.entity_id;if(!t||n===void 0)return;this._running=e,this._host.requestUpdate();let i={},s;try{let p=await t.callService("topping_control","export_peq_profile",{},{entity_id:n},!0,!0);i=Z(Z(Z(p).response)[n])}catch(p){s=nn(p)?await le(t,p):void 0}if(this._running!==e)return;let{slot:o,name:l,text:d}=i;typeof o=="string"&&typeof l=="string"&&typeof d=="string"?Object.assign(e,{slot:o,oldName:l,content:d}):this._message=s??a.peqProfiles.exportFailed,this._running=void 0,this._host.requestUpdate()}async _chooseFile(e){let t=e.target,n=this._form,i=t.files?.[0];if(!n||!i||this._running)return;let s;try{s=i.size<=sr?await i.text():void 0}catch{}t.value="",!(this._form!==n||this._running)&&(s!==void 0&&(n.content=s.replace(/\r\n?/g,`
`)),this._uncertain||(this._message=s===void 0?a.peqProfiles.fileFailed:void 0),this._host.requestUpdate())}async _copy(){let e=this._form;if(!e)return;let t=!1;try{navigator.clipboard&&(await navigator.clipboard.writeText(e.content),t=!0)}catch{}this._form===e&&(t||=this._copySelected(),this._message=t?a.peqProfiles.copied:a.peqProfiles.copyFailed,this._host.requestUpdate())}_copySelected(){let e=this._root()?.querySelector(".profile-text");if(!e)return!1;e.focus(),e.select(),e.scrollTop=0;let t=!1;try{t=document.execCommand("copy")}catch{}return t&&this._root()?.querySelector(".profile-copy")?.focus(),t}_download(){let e=this._form;if(!e)return;let t=URL.createObjectURL(new Blob([e.content],{type:"text/plain"})),n=document.createElement("a");n.href=t,n.download=lr(e.oldName??"",e.slot??""),n.click(),setTimeout(()=>URL.revokeObjectURL(t),1e4)}render(){let e=[["new",a.peqProfiles.new],["load",a.peqProfiles.load],["rename",a.peqProfiles.rename],["export",a.peqProfiles.export]],n=this._editor.cause()===void 0?this._ownReason(this._form?.kind??"new"):void 0;return c`<div
            class="profiles"
            role="group"
            aria-label=${a.peqProfiles.title}
            tabindex="-1"
        >
            <div class="pills">
                ${e.map(([i,s])=>c`<button
                            type="button"
                            class="profile-${i}"
                            aria-expanded=${this._form?.kind===i?"true":"false"}
                            ?disabled=${!this._canOpen(i)}
                            @click=${()=>this._open(i)}
                        >
                            <ha-icon icon=${or[i]} aria-hidden="true"></ha-icon>
                            <span>${s}</span>
                        </button>`)}
            </div>
            ${this._form?this._renderForm(this._form):u}
            ${n!==void 0&&this._form?.kind!=="export"&&!this._running?c`<p class="subtitle profile-reason">${n}</p>`:u}
            ${this._renderStatus()}
        </div>`}_renderStatus(){let e=this._form&&this._form.kind!=="export"&&this._editor.busy,t=this._message??(this._running?{new:a.peqProfiles.adding,load:a.peqProfiles.adding,rename:a.peqProfiles.renaming,export:a.unconfirmed}[this._running.kind]:e?a.unconfirmed:void 0);return c`<div class="profile-status" role="status" aria-live="polite">
            ${t?c`<p class=${this._uncertain?"uncertain":""}>${t}</p>`:u}
            ${this._uncertain?c`<button
                      type="button"
                      class="profile-button profile-dismiss"
                      @click=${()=>{this._uncertain=!1,this._message=void 0,this._focus(".profile-name")}}
                  >
                      ${a.peqProfiles.closeMessage}
                  </button>`:u}
        </div>`}_renderForm(e){let{kind:t,slot:n}=e,i=n===void 0?"":e.oldName?$(a.peqName,{name:e.oldName,slot:n}):n,s={new:a.peqProfiles.newTitle,load:a.peqProfiles.importTitle,rename:$(a.peqProfiles.renameTitle,{profile:i}),export:$(a.peqProfiles.exportTitle,{profile:i})}[t],o=this._running!==void 0;return c`<div
            class="panel stacked profile-form"
            role="group"
            aria-label=${s}
            tabindex="-1"
        >
            <div class="filter-name">${s}</div>
            ${t==="new"?c`<p class="subtitle">${a.peqProfiles.flat}</p>`:u}
            ${t==="export"?u:this._renderName(e,o)}
            ${t==="load"||t==="export"&&e.content?this._renderText(e,o):u}
            ${t==="new"||t==="load"?c`<p class="refusal profile-warning" id="profile-warning">
                      ${a.peqProfiles.louder}
                  </p>`:u}
            <div class="profile-buttons">
                ${t==="export"?this._renderExportButtons(e):this._renderConfirm(e,o)}
                <button
                    type="button"
                    class="profile-button profile-close"
                    aria-disabled=${o?"true":"false"}
                    @click=${()=>this._close()}
                >
                    ${a.close}
                </button>
            </div>
        </div>`}_renderName(e,t){let{nameLength:n}=this._read();return c`<label class="profile-field">
            <span class="panel-label">${a.peqProfiles.name}</span>
            <input
                type="text"
                class="entry profile-name"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                dir="auto"
                maxlength=${n??u}
                .value=${S(e.name)}
                ?readonly=${t}
                @input=${i=>{e.name=i.target.value,this._host.requestUpdate()}}
                @keydown=${i=>{i.key==="Enter"&&!i.repeat&&!i.isComposing&&i.keyCode!==229&&e.kind==="rename"&&this._confirm()}}
            />
        </label>`}_renderText(e,t){let n=e.kind==="load";return c`<label class="profile-field">
                <span class="panel-label">${a.peqProfiles.text}</span>
                <textarea
                    class="entry profile-text"
                    rows="6"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    dir="ltr"
                    wrap="off"
                    .value=${S(e.content)}
                    ?readonly=${t||!n}
                    @input=${i=>{e.content=i.target.value,this._host.requestUpdate()}}
                ></textarea>
            </label>
            ${n?c`<p class="subtitle">${a.peqProfiles.format}</p>
                      <div>
                          <button
                              type="button"
                              class="profile-button profile-choose"
                              aria-disabled=${t?"true":"false"}
                              @click=${()=>{this._running||this._root()?.querySelector(".profile-file")?.click()}}
                          >
                              ${a.peqProfiles.chooseFile}
                          </button>
                          <input
                              type="file"
                              class="profile-file"
                              accept=".txt,text/plain"
                              hidden
                              @change=${this._chooseFile.bind(this)}
                          />
                      </div>`:u}`}_renderConfirm(e,t){let n={new:a.peqProfiles.confirmNew,load:a.peqProfiles.confirmImport,rename:a.peqProfiles.confirmRename,export:""}[e.kind];return c`<button
            type="button"
            class="profile-button main profile-confirm"
            aria-describedby=${e.kind==="rename"?u:"profile-warning"}
            aria-busy=${t?"true":"false"}
            aria-disabled=${this._canConfirm(e)?"false":"true"}
            @click=${()=>this._confirm()}
        >
            ${n}
        </button>`}_renderExportButtons(e){return e.content?c`<button
                      type="button"
                      class="profile-button main profile-copy"
                      @click=${()=>this._copy()}
                  >
                      ${a.peqProfiles.copy}
                  </button>
                  <button
                      type="button"
                      class="profile-button profile-download"
                      @click=${()=>this._download()}
                  >
                      ${a.peqProfiles.download}
                  </button>`:u}};function Z(r){return typeof r=="object"&&r!==null?r:{}}function tn(r){return typeof r=="number"&&Number.isInteger(r)&&r>=0?r:void 0}function nn(r){let{code:e}=Z(r);return typeof e=="string"&&["home_assistant_error","service_validation_error","invalid_format","not_found"].includes(e)}function ar(r){let e=Z(r).translation_key;return!nn(r)||e==="maybe_added"||e==="maybe_renamed"}function lr(r,e){let t=n=>n.normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40);return`PEQ-${t(r)||t(e)||"profile"}.txt`}var gt=class extends C{roles=[...k.filter(e=>!/^(volume|mute|output(Control)?$|enabled)/.test(e)),"peqControl","peqSlotControl","peqBoost","enabledPeqSlots"];levelByDefault=!1;_editor=this._createEditor();_profiles=new _t(this._editorHost(),this._editor,()=>this.shadowRoot);_level=new V(this,()=>this._levelSource());static getConfigForm(){return ct(D(super.getConfigForm()),!1)}checkConfig(e){B(e),dt(e)}getCardSize(){return 21}getGridOptions(){return{columns:12,min_columns:9}}_findEntities(){let e=this._ids.peqBoost;super._findEntities(),this._ids.peqBoost!==e&&(this._editor.reset(),this._profiles.reset())}disconnectedCallback(){super.disconnectedCallback(),this._editor.letGo()}defaultName(){return a.peq}renderContent(e){return c`${this._renderTitle(e)} ${this._renderProfile()}
            ${this._has("peqBoost")?this._profiles.render():u}
            ${this._editor.render(!1)} ${this._level.render(this._notice())}`}};var pe={input:["inputOptionControl","enabledInputs","usbModeControl","bluetoothAudioControl","aptxControl","spdifControl"],output:["enabledOutputs","filterControl","gainControl","balanceControl","stepControl","polarityControl","modeControl"],display:["languageControl","themeControl","displayModeControl","brightnessControl","dimTimeoutControl","dimTypeControl","vuLevelControl","vuDisplayControl"],advanced:["powerTriggerControl","triggerOutControl","volumeMemoryControl","peqMemoryControl","crossfeedMemoryControl","remoteEnableControl","knobControl","knobDoubleControl","remoteMuteControl","buttonAFunction","buttonBFunction","enabledFilters","enabledPeqSlots","enabledCrossfeed"]},he=Object.keys(pe),dr=200;function pi(r){return he.some(e=>e===r)}var vt=class extends C{roles=[...k.filter(e=>!/^(volume|mute|(input|output)Control$)/.test(e)),...he.flatMap(e=>pe[e]).filter(e=>!k.includes(e)),"peqSlotControl","crossfeedTypeControl","crossfeedCControl","crossfeedSControl"];_tab;_refusal;checkConfig(e){if(e.tab!==void 0&&!pi(e.tab))throw new Error(`The card option tab must be one of: ${he.join(", ")}`)}setConfig(e){let t=this._config;super.setConfig(e),(t?.tab!==e.tab||t?.device_id!==e.device_id)&&(this._tab=void 0,this._refusal=void 0)}getCardSize(){return 10}getGridOptions(){return{columns:12,min_columns:9}}_onAction(){this._refusal=void 0}_onRefusal(e,t){let n={role:t,message:lt(e)??a.peqEditor.failed};this._refusal=n,this.requestUpdate(),le(this.hass,e).then(i=>{i!==void 0&&(n.message=i,this.requestUpdate())})}defaultName(){return a.settings}renderContent(e){let t=he.filter(o=>pe[o].some(l=>this._has(l))),n=this._config?.tab,i=this._tab??(pi(n)?n:void 0),s=t.find(o=>o===i)??t[0];return c`${this._renderTitle(e)}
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
                  </div>`}`}_notice(){let e=super._notice(),t=he.some(n=>pe[n].some(i=>!rn(i)&&y(this._setting(i))));return e===a.notice.unreachable&&t?void 0:e}_refusalIn(e){let t=this._refusal,n=t&&he.find(s=>pe[s].includes(t.role));if(!t||(n??e)!==e)return;let i=y(this._setting(t.role));if(i&&!x(i)&&(t.state??=i.state,t.state!==i.state)){this._refusal=void 0;return}return`${this._nameOf(t.role)}: ${t.message}`}_openTab(e){this._tab=e,this.requestUpdate()}_pressTab(e,t,n){let i=e.currentTarget,s=getComputedStyle(i).direction==="rtl"?-1:1,o=t.indexOf(n),l={ArrowRight:o+s,ArrowLeft:o-s,Home:0,End:t.length-1}[e.key];if(l===void 0||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();let d=t[(l+t.length)%t.length];this._openTab(d),i.querySelector(`#tab-${d}`)?.focus()}_renderTab(e){let t=pe[e].filter(o=>this._has(o)),n=t.some(o=>!y(this._setting(o))),i=this._isLive()&&n&&!this._notice()?a.notice.unavailable:void 0,s=[this._refusalIn(e),i].filter(o=>o!==void 0);return c`${Ke(t,o=>o,o=>rn(o)?this._renderChoiceGroup(o,this._nameOf(o)):this._renderSetting(o))}
            ${t.some(rn)?c`<p class="subtitle">${a.offeredHint}</p>`:u}
            <div class="editor-status" role="status" aria-live="polite">
                ${s.map(o=>c`<p>${o}</p>`)}
            </div>`}_setting(e){return this._isLive()?this._entity(e):void 0}_nameOf(e){let{hass:t}=this,n=t?.entities[this._ids[e]??""]?.name??void 0,i=hi(t?.locale?.language)===hi(t?.config?.language),s=t?.localize?.(We(e))||void 0;return(i?n??s:s??n)??e}_renderSetting(e){let t=this._nameOf(e);return c`<div class="setting ${e}">
            <span class="panel-label" aria-hidden="true">${t}</span>
            ${this._renderControl(e,t)}
        </div>`}_renderControl(e,t){let n=this._setting(e),i=y(n)?.state;if(e==="aptxControl"||e==="remoteEnableControl"){let l=Y(n);return Se(e,t,i==="on",l,()=>this._toggle(e))}if(e==="balanceControl")return this._renderBalance(t);if(e==="gainControl"){let l=this._isLive()?this._optionChoices(e):[];return this._renderChoices("segments",t,l,`gain ${w(i,"high")?"high":""}`)}let s=L(n,"options"),o=s&&e==="filterControl"?this._offered(s,"enabledFilters",i):s;return this._renderList(e,t,(o??[]).map(l=>[l,this._format(e,l)]),i,i!==void 0&&o!==void 0,x(n),l=>{this._setting(e)&&this._selectOption(e,l)})}_renderBalance(e){let t=y(this._setting("balanceControl")),{min:n,max:i,step:s}=t?.attributes??{},o=[];if(typeof n=="number"&&typeof i=="number"&&typeof s=="number"){let d=Math.round((i-n)/s);for(let p=0;d<=dr&&p<=d;p++)o.push(Math.round((n+p*s)*1e3)/1e3)}let l=t&&Number(t.state);return this._renderList("balanceControl",e,o.map(d=>[String(d),`${d>0?"+":""}${P(d,s,this.hass?.locale)}`]),l===void 0?void 0:String(l),t!==void 0&&o.length>0,x(t),d=>{let p=y(this._setting("balanceControl"));if(p&&this._isNew("balanceControl",d,String(Number(p.state)))){let f=Number(d);this._sendValue("balanceControl",d,"set_value",{value:f})}})}};function hi(r){return r==="en-GB"?"en":r}function rn(r){return Object.hasOwn(a.choiceGroups,r)}var bt=class extends C{getCardSize(){return 5}getGridOptions(){return{columns:12,min_columns:6}}contentClass(){return`${super.contentClass()} compact`}renderContent(e){return c`${this._renderHeader(e)}
            <div class="volume" role="group" aria-label=${a.volume}>
                ${this._renderMuteButton()} ${this._renderBar()}
            </div>
            ${this._renderRouteLists()}`}};var yt=class extends C{roles=["input","power"];_level=new V(this,()=>this._levelSource());getCardSize(){return 8}getGridOptions(){return{columns:12,min_columns:6}}defaultName(){return a.inputLevel.title}_notice(){}renderContent(e){return c`${this._renderTitle(e)} ${this._level.renderLarge()}`}};var xt=class extends ue{roles=[...k,...de,"peqControl","peqSlotControl","peqBoost","enabledPeqSlots","gainControl","gain","crossfeedTypeControl","crossfeedCControl","crossfeedSControl","enabledCrossfeed"];_level=new V(this,()=>this._levelSource());static getConfigForm(){return ct(D(super.getConfigForm()),!0)}checkConfig(e){B(e),dt(e)}getCardSize(){return 24}getGridOptions(){return{columns:"full",min_columns:9}}renderContent(e){return c`${this._renderHeader(e)}
            <div class="areas">
                <div class="area">
                    ${this._renderDial()} ${this._renderSteps()} ${this._renderRouteLists()}
                </div>
                ${this._renderPeq()}
                <div class="area side">${this._level.render(this._notice())} ${this._renderActions()}</div>
            </div>
            ${this._has("peqBoost")?this._renderEditor():u}`}_renderPeq(){let e=[this._renderProfile(),this._renderCurve(!0),this._has("peqBoost")?this._renderEditorButton():u,this._renderChips()].filter(t=>t!==u);return e.length?c`<div class="area sound">${e}</div>`:u}};for(let[r,e,t]of[["topping-control-small-card",bt,"small"],["topping-control-dial-card",pt,"dial"],["topping-control-medium-card",ft,"medium"],["topping-control-large-card",ht,"large"],["topping-control-wide-card",xt,"wide"],["topping-control-peq-card",gt,"peq"],["topping-control-level-card",yt,"level"],["topping-control-settings-card",vt,"settings"],["topping-control-buttons-card",ut,"buttons"]])customElements.get(r)||(customElements.define(r,e),window.customCards??=[],window.customCards.push({type:r,get name(){return a.cards[t].name},get description(){return a.cards[t].description},documentationURL:"https://github.com/RoniSeppala/ha-topping-control",preview:!0}));var fi=()=>we(document.documentElement.lang);new MutationObserver(fi).observe(document.documentElement,{attributeFilter:["lang"]});fi();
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
