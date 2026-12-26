/* MELOVA Functional Architecture V1
 * Navigation only. The original DOM elements, IDs, engine entry points, handlers,
 * form state and disabled/hidden conditions are retained. No processing is started.
 */
(() => {
  'use strict';
  const CONTROL = 'button,input,select,textarea,audio,video,canvas,a[href],summary,[role="button"],label[for]';
  const config = [
    {id:'home', title:'Accueil', desc:'Choisir un espace de travail', pages:[
      {id:'start', title:'Accueil', nodes:['@hero','@services-entry']},
      {id:'shortcuts', title:'Raccourcis d’origine', nodes:['@shortcuts']}
    ]},
    {id:'studio', title:'Studio', desc:'CRÉATIVITÉ À PORTÉE DE MAIN', pages:[
      {id:'workflow',title:'Parcours automatique',nodes:['autoControlCenter','@workflow'],links:[['Raccourcis d’origine','home','shortcuts']]},
      {id:'import',title:'Importation & vitesse',nodes:['engineSpeedPanel'],links:[['Importer la chanson originale du projet','studio','remix','originalFile'],['Initialiser le moteur audio central','engine','audio','engineInit']]},
      {id:'record',title:'Studio Pro & synchronisation',nodes:['syncCard','proStudioCard'],links:[['Synchronisation des pistes','studio','record','syncCard'],['Lignes vocales','studio','record','vocalLines'],['Pistes instrumentales','studio','record','studioInstrumentTracks'],['Anti-Duplication vocale','studio','record','antiVocalDuplication'],['Réparations ciblées','studio','record','melovaMicroRepairStage']]},
      {id:'analysis',title:'Analyse & solfège',nodes:['melovaSolfegeCard']},
      {id:'separate',title:'Séparation voix / instruments',nodes:['separateCard','melovaPreTrackSeparation'],links:[['Séparer à partir du fichier du nettoyeur','studio','clean','melovaSeparateButton']]},
      {id:'clean',title:'Nettoyer & restaurer',nodes:['cleanVoiceCard'],links:[['Son Fin — analyser ou finaliser le son','studio','master','sonFinEngine'],['Séparation avant les pistes','studio','separate','melovaPreTrackSeparation']]},
      {id:'arrange',title:'Arrangement & instruments',nodes:['instrumentCard','melovaInstrumentLibrary'],links:[['Préparer l’arrangement','studio','arrange','instrumentCard'],['Atelier d’orchestration','studio','arrange','orchestrationLab'],['Bibliothèque instrumentale','studio','arrange','melovaInstrumentLibrary'],['Rythmes & percussions','studio','rhythm','rhythms']]},
      {id:'rhythm',title:'Rythmes & percussions',nodes:['rhythms','percussionPanel']},
      {id:'remix',title:'Studio de remixes',nodes:['remixStudio','melovaRemixEnginePanel']},
      {id:'mix',title:'Mix Studio',nodes:['melovaMixStudio'],links:[['Catalogue des effets sonores','studio','fx','fxStudioCard']]},
      {id:'fx',title:'FX Studio',nodes:['fxStudioCard'],links:[['Rhythmic Drop — coupures cadencées','studio','mix','mixRhythmicDrop'],['Breakdown — passage allégé','studio','mix','mixBreakdown']]},
      {id:'master',title:'Son Fin & mastering',nodes:['sonFinEngine','masteringCard'],links:[['Importer la source de nettoyage pour l’analyse Son Fin','studio','clean','cleanVoiceFile']]},
      {id:'export',title:'Comparaison, écoute & export',nodes:['importCard','compareCard','@volume','@export']},
      {id:'project',title:'MELOVA IA & projets',nodes:['melovaIntelligenceCard']}
    ]},
    {id:'rea',title:'RÉA',desc:'TES IDÉES. TON ŒUVRE.',pages:[
      {id:'film',title:'Films & séries',nodes:['reaFilmProduction'],links:[['Chaîne de production','rea','film','reaFilmWorkflow'],['Personnages','rea','film','reaFilmCharacterStage'],['Storyboard','rea','film','reaFilmStoryboardStage'],['Séquences & montage','rea','film','reaFilmProductionStages']]},
      {id:'voice',title:'Voix de référence',nodes:['reaVoiceReferenceModule']},
      {id:'video',title:'Analyse & reconstruction vidéo',nodes:['reaVideoIntegration']},
      {id:'clip',title:'Clips & illustration musicale',nodes:['clipStudioCard','reaMusicIllustration']},
      {id:'humour',title:'Humour & vidéos IA',nodes:['reaHumourVideoIA']}
    ]},
    {id:'services',title:'Services',desc:'EXPLORER AUTREMENT',pages:[
      {id:'requests',title:'Prestations, devis & suivi',nodes:['melovaServicesCard']},
      {id:'assistance',title:'Assistance technique',nodes:['melovaAssistanceTechnique']},
      {id:'solutions',title:'Solutions professionnelles',nodes:['melovaSolutionsProfessionnelles']}
    ]},
    {id:'design',title:'Design',desc:'Création et design transversal',pages:[
      {id:'creation',title:'MELOVA DESIGN',nodes:['melovaDesignTransversal'],links:[['Demander un service ou un devis','services','requests','melovaServiceForm']]}
    ]},
    {id:'digital',title:'Digital',desc:'Sites, applications et solutions numériques',pages:[
      {id:'solutions',title:'MELOVA DIGITAL',nodes:['melovaDigitalCard']},
      {id:'voice',title:'Vocal Continuity',nodes:['melovaVocalContinuity']}
    ]},
    {id:'ecoute',title:'Écoute',desc:'Demandes, suggestions et suivi',pages:[
      {id:'requests',title:'MELOVA ÉCOUTE',nodes:['melovaEcouteCard']}
    ]},
    {id:'finance',title:'Finance Guard',desc:'Protection et continuité financières',pages:[
      {id:'guard',title:'Surveillance & alertes',nodes:['melovaFinanceGuard']}
    ]},
    {id:'security',title:'Security & Protection',desc:'Sécurité transversale',pages:[
      {id:'protection',title:'Protection & tableau de bord',nodes:['melovaSecurityProtection']}
    ]},
    {id:'engine',title:'Engine Center',desc:'Initialisation, processeurs et diagnostics',pages:[
      {id:'hub',title:'Engine Hub & initialisation',nodes:['melovaEngineHub'],links:[['Administration Services','admin','services','hubServicesAdminToken'],['Diagnostics audio et intégrité','engine','diagnostics','hubAudioFile']]},
      {id:'config',title:'Auto Config',nodes:['melovaAutoConfigCard']},
      {id:'core',title:'Core, DSP & registre',nodes:['melovaIACore','melovaProcessorRegistryCard']},
      {id:'audio',title:'Moteur audio central',nodes:['melovaEngineCard'],links:[['Commande Vitesse','studio','import','engineSpeedPanel']]},
      {id:'connections',title:'Tests de connexion',nodes:['melovaConnectionTestCard']},
      {id:'quality',title:'Contrôle qualité & audit',nodes:['melovaQualityControlCard','melovaAuditCard']},
      {id:'diagnostics',title:'Diagnostic audio & SHA-256',nodes:['@diagnostics']}
    ]},
    {id:'admin',title:'Administration',desc:'Gestion des demandes et accès autorisés',pages:[
      {id:'services',title:'Administration Services',nodes:['@administration'],links:[['Gestion des demandes Écoute','ecoute','requests','melovaEcouteEngine']]}
    ]}
  ];

  function init() {
    const main = document.querySelector('main.app');
    if (!main || document.getElementById('mf-navigation')) return;
    const originalControls = [...document.querySelectorAll(CONTROL)];
    const originalRootNodes = [...main.children, ...document.body.children].filter(e =>
      !['MAIN','HEADER','FOOTER','SCRIPT','STYLE'].includes(e.tagName));
    const nativeScroll = Element.prototype.scrollIntoView;
    const moves = [];
    const created = [];
    let root, nav, context, directory, allButton, searchPanel, pagesHost, pageSelect;
    let activeGroup = 'home', activePage = 'start', showAll = false, activeDirectory = false;
    const pageMap = new Map();
    const groupMap = new Map(config.map(g => [g.id,g]));
    const originalPageTitle = document.title;

    const el = (tag, cls, content) => {
      const node = document.createElement(tag);
      if(cls) node.className = cls;
      if(content !== undefined) node.textContent = content;
      return node;
    };
    const button = (label, action, cls='mf-button') => {
      const node = el('button',cls,label); node.type='button';
      node.addEventListener('click',action); return node;
    };
    function move(node, parent) {
      if (!node || !parent) throw Error('Missing original panel');
      moves.push({node, parent:node.parentNode, next:node.nextSibling});
      parent.appendChild(node);
    }
    function headingByPrefix(prefix) {
      return [...main.children].find(n => n.tagName==='SECTION' && !n.id && n.querySelector('h2')?.textContent.trim().startsWith(prefix));
    }
    function findSpecial(name) {
      if(name==='@hero') return main.querySelector(':scope > .hero');
      if(name==='@services-entry') return main.querySelector(':scope > .melova-services-entry');
      if(name==='@volume') return headingByPrefix('⑨ Volume');
      if(name==='@export') return headingByPrefix('⑩ Exporter');
      if(name==='@workflow') return headingByPrefix('Parcours MELOVA');
      return null;
    }
    function routeHash(g,p) { return '#melova/'+g+'/'+p; }
    function setLocation(hash, replace=false) {
      if (location.hash === hash) return;
      if(replace) history.replaceState(null,'',hash); else history.pushState(null,'',hash);
    }
    function show(g,p,{historyMode='push',scroll=true}={}) {
      if(!groupMap.has(g)) return;
      const group=groupMap.get(g);
      const descriptor=group.pages.find(x=>x.id===p)||group.pages[0];
      p=descriptor.id;
      const same=!showAll&&!activeDirectory&&activeGroup===g&&activePage===p;
      activeGroup=g; activePage=p; showAll=false; activeDirectory=false;
      directory.hidden=true; pagesHost.hidden=false; searchPanel.hidden=true;
      for (const [key, entry] of pageMap) entry.screen.hidden=key!==g+'/'+p;
      context.hidden=g==='home'&&p==='start';
      context.querySelector('.mf-group-name').textContent='MELOVA '+group.title.toUpperCase();
      context.querySelector('.mf-group-desc').textContent=group.desc;
      pageSelect.replaceChildren(...group.pages.map(x=>new Option(x.title,x.id)));
      pageSelect.value=p;
      context.querySelector('.mf-page-picker').hidden=group.pages.length<2;
      updateNav();
      document.title=g==='home'?originalPageTitle:'MELOVA · '+group.title+' · '+descriptor.title;
      if(historyMode!=='none') setLocation(routeHash(g,p),historyMode==='replace');
      if(scroll&&!same) window.scrollTo({top:0,behavior:'instant'});
      if(!same)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
    }
    function updateNav() {
      nav.querySelectorAll('button[data-mf-group]').forEach(b=>{
        const isActive= !showAll && (activeDirectory?b.dataset.mfGroup==='more':b.dataset.mfGroup===activeGroup || (b.dataset.mfGroup==='more'&&!['home','studio','rea','services'].includes(activeGroup)));
        if(isActive)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      });
    }
    function openDirectory(historyMode='push') {
      activeDirectory=true;showAll=false;pagesHost.hidden=true;context.hidden=true;searchPanel.hidden=false;directory.hidden=false;updateNav();
      if(historyMode!=='none')setLocation('#melova/menu',historyMode==='replace');
      window.scrollTo({top:0,behavior:'instant'});
    }
    function openAll(historyMode='push') {
      activeDirectory=false;showAll=true;pagesHost.hidden=false;context.hidden=true;directory.hidden=true;searchPanel.hidden=true;
      for(const entry of pageMap.values()) entry.screen.hidden=false;
      updateNav();
      if(historyMode!=='none')setLocation('#melova/all',historyMode==='replace');
      window.scrollTo({top:0,behavior:'instant'});
      requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
    }
    function owner(target) {
      const screen=target?.closest?.('[data-mf-screen]');
      return screen? pageMap.get(screen.dataset.mfScreen):null;
    }
    function reveal(target,{scroll=true}={}) {
      const entry=owner(target);
      if(entry&&!showAll)show(entry.group.id,entry.page.id,{scroll:false});
      if(scroll&&target&&nativeScroll)nativeScroll.call(target,{behavior:'smooth',block:'start'});
    }
    function go(g,p,id) {
      show(g,p);
      if(id) {const target=document.getElementById(id); if(target&&nativeScroll)nativeScroll.call(target,{behavior:'smooth',block:'start'});}
    }
    function resolveHash() {
      const hash=location.hash;
      if(hash==='#melova/menu')return openDirectory('none');
      if(hash==='#melova/all')return openAll('none');
      const match=/^#melova\/([^/]+)\/([^/]+)$/.exec(hash);
      if(match&&pageMap.has(match[1]+'/'+match[2]))return show(match[1],match[2],{historyMode:'none'});
      const target=hash.length>1?document.getElementById(hash.slice(1)):null;
      if(target&&owner(target)) {reveal(target);return;}
      show('home','start',{historyMode:'replace'});
    }
    function commandLabel(node) {
      // Never read input values or administrative tokens.
      if(node.matches('button,summary,a[href]'))return node.textContent.trim().replace(/\s+/g,' ').slice(0,150)||node.getAttribute('aria-label');
      return node.getAttribute('aria-label')||node.labels?.[0]?.textContent.trim().replace(/\s+/g,' ').slice(0,150)||node.getAttribute('placeholder')||node.id;
    }
    const normalize = text => String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    function search(query, results) {
      results.replaceChildren();
      const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
      if(!terms.length)return;
      const matching=[];
      for (const control of document.querySelectorAll('button,input,select,textarea,summary,a[href]')) {
        if(control.type==='hidden'||!owner(control)||control.matches('.mf-button,.mf-link,.mf-home-tile,.mf-directory-link,.mf-search-result'))continue;
        const label=commandLabel(control);
        if(!label)continue;
        const entry=owner(control);
        if(terms.every(t=>normalize(label+' '+entry.group.title+' '+entry.page.title+' '+control.id).includes(t))){
          matching.push({control,label,entry});
        }
      }
      if(!matching.length){results.append(el('p','mf-muted','Aucune commande trouvée. Essaie un autre terme.'));return;}
      results.append(el('p','mf-muted',matching.length+' commande(s) trouvée(s)'));
      for(const {control,label,entry} of matching.slice(0,50)){
        const row=button(label,()=>{show(entry.group.id,entry.page.id); 
          // If the command belongs to an intentionally collapsed or conditional panel,
          // take the user to its page. Do not override the engine's visibility conditions.
          if(control.getClientRects().length){nativeScroll?.call(control,{block:'center',behavior:'smooth'});control.focus?.({preventScroll:true});}
          else nativeScroll?.call(entry.screen,{block:'start',behavior:'smooth'});
        },'mf-search-result');
        row.append(el('small','',entry.group.title+' / '+entry.page.title+(control.disabled?' · actuellement indisponible':'')));
        results.append(row);
      }
      if(matching.length>50)results.append(el('p','mf-muted','Affichage des 50 premiers résultats. Précise la recherche.'));
    }

    try {
      // Resolve every source element before changing the DOM.
      const resolved=new Map();
      for(const group of config)for(const page of group.pages)for(const id of page.nodes){
        if(id==='@administration'||id==='@diagnostics'||id==='@shortcuts')continue;
        const node=id.startsWith('@')?findSpecial(id):document.getElementById(id);
        if(!node)throw Error('Original compartment not found: '+id);
        resolved.set(id,node);
      }
      // The Hub historically contains admin and diagnostics as flat siblings.
      // Keep each original heading, input, status and list; move complete sibling ranges.
      const hub=resolved.get('melovaEngineHub');
      const adminHeading=[...hub.children].find(n=>n.tagName==='H3'&&n.textContent.includes('Administration MELOVA SERVICES'));
      const diagnosticHeading=[...hub.children].find(n=>n.tagName==='H3'&&n.textContent.includes('Diagnostic audio local'));
      const adminEnd=document.getElementById('hubServicesAdminList');
      const diagEnd=document.getElementById('hubIntegrityReport');
      function rangeCard(start,end,id){
        if(!start||!end||start.parentElement!==hub||end.parentElement!==hub)throw Error('Hub sibling range absent: '+id);
        const siblings=[...hub.children],a=siblings.indexOf(start),b=siblings.indexOf(end);
        if(a<0||b<a)throw Error('Invalid Hub sibling range');
        const card=el('section','card mf-section');card.dataset.mfGenerated=id;created.push(card);
        for(const node of siblings.slice(a,b+1))move(node,card);
        return card;
      }
      resolved.set('@administration',rangeCard(adminHeading,adminEnd,'administration'));
      resolved.set('@diagnostics',rangeCard(diagnosticHeading,diagEnd,'diagnostics'));
      // Keep the legacy navigation buttons, but put them in a separate home page
      // so automatic arrangement no longer competes with service navigation.
      const legacyCenter=resolved.get('autoControlCenter');
      const legacyShortcuts=el('section','card mf-section');legacyShortcuts.dataset.mfGenerated='shortcuts';created.push(legacyShortcuts);
      legacyShortcuts.append(el('h2','','Liste des raccourcis MELOVA'));
      for(const child of [...legacyCenter.children]){
        if(child.id==='melovaShortcutList'||child.classList.contains('grid')||child.matches('button.tile'))move(child,legacyShortcuts);
      }
      resolved.set('@shortcuts',legacyShortcuts);

      root=el('div','mf-architecture');root.id='mf-navigation';created.push(root);
      context=el('header','mf-context');
      const title=el('h1','mf-group-name');context.append(title,el('p','mf-group-desc'));
      const picker=el('div','mf-page-picker');
      const label=el('label','','Espace de travail');label.htmlFor='mf-page-select';
      pageSelect=el('select');pageSelect.id='mf-page-select';
      pageSelect.addEventListener('change',()=>show(activeGroup,pageSelect.value));
      picker.append(label,pageSelect);context.append(picker);
      directory=el('section','mf-directory');directory.append(el('h1','','Tous les compartiments'));
      const dirGrid=el('div','mf-directory-grid');
      for(const group of config.filter(g=>g.id!=='home')){
        const groupCard=el('div','mf-directory-group');
        groupCard.append(el('h2','',group.title),el('p','mf-muted',group.desc));
        for(const page of group.pages)groupCard.append(button(page.title,()=>go(group.id,page.id),'mf-directory-link'));
        dirGrid.append(groupCard);
      }
      directory.append(dirGrid,button('Raccourcis d’origine',()=>go('home','shortcuts'),'mf-button mf-outline'));
      allButton=button('Afficher tous les modules (vue complète)',()=>openAll(),'mf-button mf-outline');
      directory.append(allButton);

      searchPanel=el('section','mf-search-panel');
      const searchLabel=el('label','','Rechercher une commande');searchLabel.htmlFor='mf-command-search';
      const searchInput=el('input');searchInput.id='mf-command-search';searchInput.type='search';searchInput.placeholder='Ex. : vitesse, mastering, export…';searchInput.autocomplete='off';
      const results=el('div','mf-search-results');results.setAttribute('aria-live','polite');
      searchInput.addEventListener('input',()=>search(searchInput.value,results));
      searchPanel.append(searchLabel,searchInput,results);
      pagesHost=el('div','mf-pages');
      root.append(el('p','mf-revision','Architecture V1 · Préproduction'),context,searchPanel,directory,pagesHost);
      // Move specialized panels to their assigned screens. Original
      // wrappers retain their own child controls, minus the independent panels.
      for(const group of config)for(const page of group.pages){
        const screen=el('section','mf-screen');screen.dataset.mfScreen=group.id+'/'+page.id;
        const h=el('h2','mf-screen-title',page.title);screen.append(h);
        if(group.id!=='home'&&page.links?.length){
          const related=el('div','mf-related');
          for(const [title,g,p,id] of page.links)related.append(button(title,()=>go(g,p,id),'mf-link'));
          screen.append(related);
        }
        if(group.id==='home'&&page.id==='start'){
          const grid=el('div','mf-home-grid');
          for(const g of config.filter(x=>x.id!=='home')){
            const tile=button(g.title,()=>go(g.id,g.pages[0].id),'mf-home-tile');
            tile.append(el('small','',g.desc));grid.append(tile);
          }
          screen.append(grid,button('Toutes les commandes et recherche',()=>openDirectory(),'mf-button mf-outline'),button('Raccourcis d’origine',()=>go('home','shortcuts'),'mf-button mf-outline'));
        }
        pagesHost.append(screen);pageMap.set(group.id+'/'+page.id,{group,page,screen});
        for(const id of page.nodes)move(resolved.get(id),screen);
      }
      // Safety net: discovered but not mapped top-level panels remain available.
      const leftovers=originalRootNodes.filter(n=>!owner(n));
      if(leftovers.length){
        const group=groupMap.get('engine'),page={id:'additional',title:'Autres modules existants',nodes:[]};
        group.pages.push(page);
        const screen=el('section','mf-screen');screen.dataset.mfScreen='engine/additional';screen.append(el('h2','mf-screen-title',page.title));
        pagesHost.append(screen);pageMap.set('engine/additional',{group,page,screen});
        for(const n of leftovers)move(n,screen);
        directory.append(button(page.title,()=>go('engine','additional'),'mf-directory-link'));
      }
      const footer=main.querySelector(':scope > footer');
      main.insertBefore(root,footer||null);
      nav=el('nav','mf-bottom-nav');nav.setAttribute('aria-label','Navigation principale');created.push(nav);
      for(const [id,title,symbol] of [['home','Accueil','⌂'],['studio','Studio','♫'],['rea','RÉA','▶'],['services','Services','◇'],['more','Plus','☰']]){
        const b=button(title,()=>id==='more'?openDirectory():go(id,groupMap.get(id).pages[0].id),'mf-nav-button');
        b.dataset.mfGroup=id;
        const icon=el('span','mf-nav-symbol',symbol);icon.setAttribute('aria-hidden','true');b.prepend(icon);nav.append(b);
      }
      document.body.append(nav);
      // Assert every existing command/control is still the original connected node.
      const lost=originalControls.filter(c=>!c.isConnected);
      if(lost.length)throw Error('Original controls disconnected: '+lost.length);
      const outside=originalControls.filter(c=>!owner(c)&&!c.closest('header,footer'));
      if(outside.length)throw Error('Original controls outside compartments: '+outside.map(c=>c.id||c.tagName).join(', '));

      // Keep existing shortcuts, including internal script-driven navigation.
      // Only reveal a page when an original scroll targets an actual panel.
      if(nativeScroll)Element.prototype.scrollIntoView=function(...args){
        if(!showAll&&owner(this)&&(activeDirectory||owner(this).screen.hidden))reveal(this,{scroll:false});
        return nativeScroll.apply(this,args);
      };
      const intercept = event=>{
        const shortcut=event.target.closest?.('button[onclick]');
        if(!shortcut||!shortcut.closest('#autoControlCenter,[data-mf-generated="shortcuts"]'))return;
        const match=shortcut.getAttribute('onclick').match(/getElementById\(['"]([^'"]+)['"]\)\.(?:click|scrollIntoView)\(/);
        if(match){
          const target=document.getElementById(match[1]);
          if(target&&owner(target)&&!showAll)reveal(target,{scroll:false});
        }
      };
      document.addEventListener('click',intercept,true);
      window.addEventListener('popstate',resolveHash);
      window.addEventListener('hashchange',resolveHash);
      document.documentElement.classList.add('mf-enabled');
      // Remove only the detached, literal "\\n" artifacts between HTML elements.
      for(const parent of [document.body,main])for(const node of [...parent.childNodes]){
        if(node.nodeType===Node.TEXT_NODE&&/^(?:\s|\\n)+$/.test(node.textContent)&&node.textContent.includes('\\n'))node.remove();
      }
      window.MELOVA_FUNCTIONAL_ARCHITECTURE=Object.freeze({
        version:'1.0.0',originalControls:originalControls.length,
        initialAudit:Object.freeze({originalControls:originalControls.length,connected:originalControls.length,assigned:originalControls.length,pages:pageMap.size}),
        missingControls:0, pages:pageMap.size,
        navigate:(group,page)=>go(group,page),showAll:()=>openAll(),
        audit:()=>({originalControls:originalControls.length,connected:originalControls.filter(c=>c.isConnected).length,
          assigned:originalControls.filter(c=>owner(c)||c.closest('header,footer')).length,pages:pageMap.size})
      });
      resolveHash();
    } catch(error) {
      // A failed organization leaves the complete original workspace usable.
      if(nativeScroll)Element.prototype.scrollIntoView=nativeScroll;
      for(const record of moves.reverse()){
        if(record.parent)record.parent.insertBefore(record.node,record.next?.parentNode===record.parent?record.next:null);
        else record.node.remove();
      }
      for(const node of created.reverse())node.remove();
      document.documentElement.classList.remove('mf-enabled');
      console.error('MELOVA functional architecture fallback:',error);
    }
  }
  // Wait for the legacy scripts and ES-module engines to initialize.
  if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
