import type {Db} from 'mongodb';
import type {SealedRecord,SealedSettings,UserRecord,StoredRecord,StoredSettings} from './types';
import type {InstanceBrand} from './instance-brand.ts';
import {validateInstanceBrand} from './instance-brand.ts';
import {validateBrandImages} from './brand-image-server.ts';
import {isSealed,isSealedSettings} from './validation.ts';

export type RestoreInput={confirmReplace:true;items:SealedRecord[];settings:SealedSettings;brand?:InstanceBrand};

/** Valida o lote inteiro ANTES de apagar qualquer documento. O servidor nunca recebe plaintext. */
export function validateRestoreInput(value:unknown):RestoreInput{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Lote de restauração inválido.');
  const data=value as Record<string,unknown>;
  if(data.confirmReplace!==true||!Array.isArray(data.items)||data.items.length>500||!isSealedSettings(data.settings))
    throw new Error('Confirmação, preferências ou quantidade de registros inválida.');
  if(data.items.some(item=>!isSealed(item)))throw new Error('Registro cifrado inválido no backup.');
  const ids=new Set<string>();
  for(const item of data.items as SealedRecord[]){
    if(ids.has(item.id))throw new Error('Backup contém IDs de registros duplicados.');
    ids.add(item.id);
  }
  let brand:InstanceBrand|undefined;
  if(data.brand!==undefined){
    brand=validateInstanceBrand(data.brand);
    validateBrandImages(brand);
  }
  return {confirmReplace:true,items:data.items as SealedRecord[],settings:data.settings as SealedSettings,
    ...(brand!==undefined?{brand}: {})};
}

/** Troca somente entradas, preferências e aparência, numa transação MongoDB.
 * Senha administrativa, código de recuperação, envelope e infraestrutura são preservados.
 */
export async function replaceVaultFromBackup(db:Db,ownerSessionVersion:number,payload:RestoreInput){
  if(!Number.isSafeInteger(ownerSessionVersion)||ownerSessionVersion<1)throw new Error('Sessão inválida.');
  const session=db.client.startSession();
  try{
    await session.withTransaction(async()=>{
      const owner=await db.collection<UserRecord>('users').findOne({_id:'owner'},
        {projection:{_id:1,sessionVersion:1},session});
      if(!owner||owner.sessionVersion!==ownerSessionVersion)throw new Error('Sessão expirada.');
      await db.collection<StoredRecord>('entries').deleteMany({ownerId:'owner'},{session});
      if(payload.items.length){
        await db.collection<StoredRecord>('entries').insertMany(payload.items.map(item=>({
          _id:item.id,ownerId:'owner',iv:item.iv,data:item.data,createdAt:new Date(),updatedAt:new Date(),
        })),{session,ordered:true});
      }
      await db.collection<StoredSettings>('vault_settings').updateOne({_id:'owner',ownerId:'owner'},
        {$set:{iv:payload.settings.iv,data:payload.settings.data,updatedAt:new Date()},$setOnInsert:{ownerId:'owner'}},
        {upsert:true,session});
      if(payload.brand){
        const set:Record<string,string>={vaultName:payload.brand.vaultName,
          vaultDescription:payload.brand.vaultDescription,accentColor:payload.brand.accentColor};
        const unset:Record<string,1>={};
        for(const field of ['logoImage','iconImage'] as const){
          if(typeof payload.brand[field]==='string')set[field]=payload.brand[field];
          else unset[field]=1;
        }
        await db.collection<UserRecord>('users').updateOne({_id:'owner'},{$set:set,$unset:unset},{session});
      }
    },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
  }finally{await session.endSession();}
}
