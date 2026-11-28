import {labHint} from './aws/lab-hints';
import {aiQuizRead,aiQuizWrite} from './aws/ai-quiz';
import 'server-only';
import {aiConfiguration} from './aws/ai-provider';
import {tutorAnswer,reserveTutorRequest,syncEmbeddings} from './aws/ai-tutor';
import {postgresDatabase} from './aws/postgres';
import {S3Storage} from './aws/storage';
import {directUpload} from './aws/uploads';
// Server-only adapters are initialized lazily so a build needs no credentials.
let storage: S3Storage | undefined;
export const env: any = new Proxy({}, {get(_target, key: string) {
  if (key==='AI') return {configured:()=>!!aiConfiguration(),tutor:tutorAnswer,reserve:reserveTutorRequest,release:async(s:any,u:any,id:string)=>s.run('DELETE FROM ai_daily_reservations WHERE user_id=? AND request_id=?',u.id,id),sync:syncEmbeddings};
  if(key==='AI_READ')return async(s:any,_req:Request,path:string[],u:any)=>aiQuizRead(s,path,u);
  if(key==='AI_WRITE')return async(s:any,path:string[],u:any,b:any)=>(await aiQuizWrite(s,path,u,b))??labHint(s,path,u,b);
  if (key==='DB') return postgresDatabase();
  if (key==='BUCKET') return storage ??= new S3Storage(process.env.S3_BUCKET!);
  if (key==='DIRECT_UPLOAD') return directUpload;
  return process.env[key];
}});
