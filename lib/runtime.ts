import 'server-only';
import {postgresDatabase} from './aws/postgres';
export const env:any=new Proxy({},{get(_target,key:string){
  if(key==='DB')return postgresDatabase();
  return process.env[key];
}});
