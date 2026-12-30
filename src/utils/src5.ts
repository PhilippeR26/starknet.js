import { RpcProvider } from '../provider';
import type { BigNumberish } from '../types';
import { RpcError } from './errors';
import { toHex } from './num';

/**
 * Ask a contract if it supports an interface (SNIP-5, the ERC-165 of Starknet).
 * @param {RpcProvider} provider the provider used to call the contract.
 * @param {BigNumberish} contractAddress the address of the contract.
 * @param {BigNumberish} interfaceId the identifier of the interface.
 * @returns {Promise<boolean>} true if the contract answers "yes". False if it answers "no", if it
 * cannot answer (it has no `supports_interface` entrypoint, or it fails), or if it does not exist.
 * @throws {Error} the error of the node, for example when the node cannot be reached.
 * @example
 * ```typescript
 * const snip9InterfaceV2Id = constants.SNIP9_V2_INTERFACE_ID;
 * const result = await src5.supportsInterface(myProvider, accountAddress, snip9InterfaceV2Id);
 * // result = true
 * ```
 */
export async function supportsInterface(
  provider: RpcProvider,
  contractAddress: BigNumberish,
  interfaceId: BigNumberish
): Promise<boolean> {
  const call = {
    contractAddress: toHex(contractAddress),
    entrypoint: 'supports_interface',
    calldata: [toHex(interfaceId)],
  };
  try {
    const resp = await provider.callContract(call);
    // An empty answer counts as "no"
    return BigInt(resp[0] ?? 0) !== 0n;
  } catch (error) {
    const contractCannotAnswer =
      error instanceof RpcError &&
      (error.isType('CONTRACT_NOT_FOUND') ||
        error.isType('ENTRYPOINT_NOT_FOUND') ||
        error.isType('CONTRACT_ERROR'));
    if (contractCannotAnswer) return false;
    throw error;
  }
}
