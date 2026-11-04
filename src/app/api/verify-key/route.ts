import type {NextRequest} from 'next/server';
import {getSession} from '@/lib/auth';
import {body,json,noSession} from '@/lib/http';
import {canonicalVerifier} from '@/lib/api-verification';
import {verifyApiKey} from '@/lib/api-verification-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Limite oportunista por instância; em serverless não substitui rate-limit distribuído no provedor.
let windowStart=0,requests=0;
export async function POST(req:NextRequest) {
  try {
    if(!await getSession())return noSession();
    const data=await body(req,9000); // Origem exata, JSON, tamanho e autenticação obrigatórios.
    if(data.consent!==true||typeof data.service!=='string'||!canonicalVerifier(data.service)||
      typeof data.secret!=='string'||!data.secret.trim()||data.secret.length>8000||/[\r\n\0]/.test(data.secret)||
      Object.keys(data).some(k=>!['consent','service','secret'].includes(k))) {
      return json({error:'Serviço, chave ou consentimento inválido.'},400);
    }
    const now=Date.now();if(now-windowStart>60_000){windowStart=now;requests=0;}
    if(++requests>12)return json({error:'Limite temporário de verificações. Tente novamente mais tarde.'},429);
    const result=await verifyApiKey(data.service,data.secret);
    return json(result);
  } catch {
    // Nunca registrar erros brutos ou conteúdos do request neste endpoint.
    return json({error:'Não foi possível verificar. Tente novamente mais tarde.'},503);
  }
}
