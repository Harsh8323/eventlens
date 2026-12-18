import {rateLimit, type Options} from "express-rate-limit";
import {z} from "zod";

export type Quotas={service:number,project:number,visitor:number};
export function quotas():Quotas{
 const limit=z.coerce.number().int().positive().max(1000000);
 return {
 service:limit.parse(process.env.EVENTLENS_SERVICE_RPM??12000),
 project:limit.parse(process.env.EVENTLENS_PROJECT_RPM??3000),
 visitor:limit.parse(process.env.EVENTLENS_VISITOR_RPM??120)
 };
}

export function throttle(limit:number,keyGenerator:Options["keyGenerator"]){
 return rateLimit({windowMs:60000,limit,keyGenerator,standardHeaders:"draft-7",legacyHeaders:false,
 handler:(_req,res)=>{res.status(429).json({error:"Event limit reached",retryAfter:Number(res.get("Retry-After"))})}});
}
