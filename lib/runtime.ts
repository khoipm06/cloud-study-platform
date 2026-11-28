import 'server-only';
import {postgresDatabase} from './aws/postgres';
import {S3Storage} from './aws/storage';
import {directUpload} from './aws/uploads';
let storage:S3Storage|undefined;
export const env:any=new Proxy({},{get(_target,key:string){
  if(key==='DB')return postgresDatabase();
  if(key==='BUCKET')return storage??=new S3Storage(process.env.S3_BUCKET!);
  if(key==='DIRECT_UPLOAD')return directUpload;
  return process.env[key];
}});
