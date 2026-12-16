import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

/**
 * Hash de contraseñas con scrypt (incluido en Node: sin dependencias nativas
 * que compilar en Windows). Formato guardado: scrypt$<salt hex>$<hash hex>.
 */
const scrypt = promisify(scryptCb) as (pwd: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const LONGITUD = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, LONGITUD);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verificarPassword(password: string, guardado: string): Promise<boolean> {
  const [algoritmo, saltHex, hashHex] = guardado.split('$');
  if (algoritmo !== 'scrypt' || !saltHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = await scrypt(password, Buffer.from(saltHex, 'hex'), esperado.length);
  return timingSafeEqual(esperado, calculado);
}
