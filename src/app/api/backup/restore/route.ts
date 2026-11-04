import {NextRequest} from 'next/server';
import {getSession} from '@/lib/auth';
import {database} from '@/lib/mongo';
import {body,error,json,noSession} from '@/lib/http';
import {replaceVaultFromBackup,validateRestoreInput} from '@/lib/restore-backup';

export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Só recebe lote cifrado + marca pública, com sessão e mesma origem.
 * Exige confirmação explícita; a troca é atômica em MongoDB com transações.
 */
export async function POST(req:NextRequest){
  try{
    const user=await getSession();if(!user)return noSession();
    const data=await body(req,12_000_000);
    let input;
    try{input=validateRestoreInput(data);}catch(e){
      return json({error:e instanceof Error?e.message:'Backup inválido.'},400);
    }
    await replaceVaultFromBackup(await database(),user.sessionVersion,input);
    return json({ok:true,restored:input.items.length});
  }catch(e){return error(e);}
}
