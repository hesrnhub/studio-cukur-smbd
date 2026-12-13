import { promises as dns } from 'dns';

const NOT_FOUND = new Set(['ENOTFOUND', 'ENODATA']);

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
   return Promise.race([
     p,
     new Promise<T>((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), ms)),
   ]);
 }

 export async function emailDomainExists(email: string): Promise<boolean> {
   const domain = email.split('@')[1];
   if (!domain) return false;

   try {
     const mx = await withTimeout(dns.resolveMx(domain), 3000);
     if (mx.length > 0) return true;
   } catch (err: any) {
     if (!NOT_FOUND.has(err?.code)) return true; 
   }

   try {
     const a = await withTimeout(dns.resolve4(domain), 3000);
     return a.length > 0;
   } catch (err: any) {
     return !NOT_FOUND.has(err?.code);
   }
 }