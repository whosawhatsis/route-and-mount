const key='fw-projects';
const legacyKey='fw-project';

export function readLocalProjects(storage){
 const stored=storage.getItem(key);
 if(stored!==null&&stored!==undefined){
  const library=JSON.parse(stored);
  if(!Array.isArray(library.projects)||!library.projects.some(entry=>entry.id===library.active))
   throw Error('Could not read the local project list.');
  return library;
 }
 const legacy=storage.getItem(legacyKey);
 return legacy?{active:'first-project',projects:[{id:'first-project',project:JSON.parse(legacy)}]}:{active:null,projects:[]};
}

export function storeLocalProject(storage,id,project,{activate=false}={}){
 const library=readLocalProjects(storage);
 const entry=library.projects.find(item=>item.id===id);
 if(entry)entry.project=project;
 else library.projects.push({id,project});
 if(activate||!library.active)library.active=id;
 storage.setItem(key,JSON.stringify(library));
 // Keep the legacy copy until the replacement is durable.
 storage.removeItem?.(legacyKey);
}
