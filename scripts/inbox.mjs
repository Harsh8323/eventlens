import {readdir,readFile,stat} from "node:fs/promises";
const dir=".data/mail/";
const files=await readdir(dir).catch(error=>{if(error.code==="ENOENT")return [];throw error});
let count=0;
for(const name of files.sort().reverse()){
 if(!name.endsWith(".txt"))continue;
 const {mtimeMs}=await stat(dir+name);
 if(Date.now()-mtimeMs>=900000)continue;
 console.log(new Date(mtimeMs).toLocaleString()+"\n"+await readFile(dir+name,"utf8")+"\n");
 if(++count===10)break;
}
if(!count)console.log("No recent local messages. Request a new code in EventLens.");
