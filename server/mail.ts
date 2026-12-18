import {mkdir,writeFile,readdir,unlink,stat} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import nodemailer from "nodemailer";

export type Message={to:string,username:string,purpose:"verify"|"reset",code:string};
export type Delivery=(message:Message)=>Promise<void>;
export const validity=15*60*1000;

export function mailDelivery():Delivery{
 const url=process.env.SMTP_URL;
 const from=process.env.SMTP_FROM;
 if(Boolean(url)!==Boolean(from)) throw Error("Set both SMTP_URL and SMTP_FROM.");
 if(!url && process.env.EVENTLENS_HTTPS==="1")throw Error("Configure SMTP for HTTPS deployments.");
 const smtp=url?nodemailer.createTransport(url):null;
 return async({to,username,purpose,code})=>{
   const subject=purpose==="verify"?"Verify your EventLens email":"Reset your EventLens password";
   const text=["Hello "+username+",","",subject+" with this code:",code,"","This code expires in 15 minutes. Do not share it. If you did not request it, ignore this message."].join("\n");
   if(smtp){
     await smtp.sendMail({from,to,subject,text});
     return;
   }
   // Test mail is never served by Next.js or the API.
   const dir=".data/mail";
   await mkdir(dir,{recursive:true,mode:0o700});
   for(const file of await readdir(dir)){
     if(!file.endsWith(".txt"))continue;
     const path=dir+"/"+file;
     const info=await stat(path).catch(()=>null);
     if(info&&Date.now()-info.mtimeMs>validity) await unlink(path).catch(()=>{});
   }
   await writeFile(dir+"/"+Date.now()+"-"+randomUUID()+".txt","To: "+to+"\n"+subject+"\n\n"+text,{mode:0o600});
 };
}
