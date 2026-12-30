import { RpcError, RpcProvider, constants, src5 } from '../../src';

describe('src5.supportsInterface', () => {
  const provider = new RpcProvider({ nodeUrl: 'fake' });
  const address = '0x123';
  const interfaceId = constants.SNIP9_V2_INTERFACE_ID;

  test('answers true when the contract answers true', async () => {
    jest.spyOn(provider, 'callContract').mockResolvedValue(['0x1']);

    expect(await src5.supportsInterface(provider, address, interfaceId)).toBe(true);
  });

  test('answers false when the contract does not exist', async () => {
    const error = new RpcError({ code: 20, message: 'Contract not found' }, 'starknet_call', {});
    jest.spyOn(provider, 'callContract').mockRejectedValue(error);

    expect(await src5.supportsInterface(provider, address, interfaceId)).toBe(false);
  });

  test('answers false when the contract has no supports_interface entrypoint', async () => {
    const error = new RpcError(
      { code: 21, message: 'Requested entry point does not exist in the contract' },
      'starknet_call',
      {}
    );
    jest.spyOn(provider, 'callContract').mockRejectedValue(error);

    expect(await src5.supportsInterface(provider, address, interfaceId)).toBe(false);
  });

  test('answers false when the contract fails, like an old Cairo 0 proxy', async () => {
    const error = new RpcError(
      { code: 40, message: 'Contract error', data: { revert_error: 'the call failed' } },
      'starknet_call',
      {}
    );
    jest.spyOn(provider, 'callContract').mockRejectedValue(error);

    expect(await src5.supportsInterface(provider, address, interfaceId)).toBe(false);
  });

  test('throws the error of the node when the node does not answer', async () => {
    jest.spyOn(provider, 'callContract').mockRejectedValue(new Error('fetch failed'));

    await expect(src5.supportsInterface(provider, address, interfaceId)).rejects.toThrow(
      'fetch failed'
    );
  });
});
