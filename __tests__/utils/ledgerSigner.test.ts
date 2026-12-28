/* eslint-disable max-classes-per-file */
import Transport from '@ledgerhq/hw-transport';
import {
  constants,
  LedgerSigner231 as StarknetLedgerSigner231,
  RPC,
  type V3InvocationsSignerDetails,
} from '../../src';
import {
  LedgerSigner,
  LedgerSigner111,
  LedgerSigner221,
  LedgerSigner231,
  getLedgerPathBuffer,
  getLedgerPathBuffer111,
  getLedgerPathBuffer221,
} from '../../src/ledger';

/**
 * A Ledger transport that always answers the same bytes.
 * It extends the real `Transport` class of Ledger, so `send` runs the real Ledger code:
 * the answer must end with the status word 0x9000 (success).
 */
class FixedAnswerTransport extends Transport {
  private readonly answer: Buffer;

  constructor(answer: number[]) {
    super();
    this.answer = Buffer.from(answer);
  }

  async exchange(_apdu: Buffer): Promise<Buffer> {
    return this.answer;
  }
}

/**
 * A Ledger transport that answers the calls of an invoke V3 as the Starknet APP does
 * (https://github.com/LedgerHQ/app-starknet/blob/develop/docs/apdu.md): an APDU is refused while
 * the previous one is pending, and the signature comes only with the answer to the last APDU.
 */
class InvokeV3Transport extends Transport {
  /** [P1, P2, number of felts] of each APDU that holds a part of a call */
  readonly callApdus: number[][] = [];

  /** The felts of the last APDU received for each P1 */
  readonly felts: number[][] = [];

  constructor(
    private readonly callP1: number,
    private readonly nbCallApdus: number
  ) {
    super();
  }

  exchange(apdu: Buffer): Promise<Buffer> {
    return this.exchangeAtomicImpl(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 1);
      });
      const [, , p1, p2, length] = apdu;
      if (p1 === this.callP1) this.callApdus.push([p1, p2, length / 32]);
      // An APDU has a header of 5 bytes, then 32 bytes for each felt.
      // The tests use small felts, so the last byte of each felt is enough.
      this.felts[p1] = [];
      for (let i = 5 + 31; i < apdu.length; i += 32) this.felts[p1].push(apdu[i]);
      const isLast = this.callApdus.length === this.nbCallApdus;
      // hash (32 bytes), signature length, r (32 bytes), s (32 bytes), v
      const signed = [
        ...Array(31).fill(0),
        7,
        65,
        ...Array(31).fill(0),
        8,
        ...Array(31).fill(0),
        9,
      ];
      return Buffer.from([...(isLast ? [...signed, 0] : []), 0x90, 0x00]);
    }) as Promise<Buffer>;
  }
}

describe('starknet/ledger', () => {
  test('a LedgerSigner231 of starknet/ledger is also a LedgerSigner231 of starknet', () => {
    const signer = new LedgerSigner231(new FixedAnswerTransport([]), 0);
    expect(signer).toBeInstanceOf(StarknetLedgerSigner231);
  });

  test('getAppVersion reads the APP version through the Ledger transport', async () => {
    // The Ledger answers 2, 3, 1, then the status word 0x9000.
    const signer = new LedgerSigner231(new FixedAnswerTransport([2, 3, 1, 0x90, 0x00]), 0);
    expect(await signer.getAppVersion()).toBe('2.3.1');
  });

  test('LedgerSigner111 gives transporter the type of the transport, not any', () => {
    const signer = new LedgerSigner111(new FixedAnswerTransport([]), 0);
    // Checked by `npm run ts:check`: if `transporter` were `any`, this line would compile,
    // and the unused `@ts-expect-error` would make ts:check fail.
    // @ts-expect-error `FixedAnswerTransport` has no `notAMethod`.
    const missing = signer.transporter.notAMethod;
    expect(missing).toBeUndefined();
  });

  test('LedgerSigner221 gives transporter the type of the transport, not any', () => {
    const signer = new LedgerSigner221(new FixedAnswerTransport([]), 0);
    // Checked by `npm run ts:check`, as for LedgerSigner111.
    // @ts-expect-error `FixedAnswerTransport` has no `notAMethod`.
    const missing = signer.transporter.notAMethod;
    expect(missing).toBeUndefined();
  });

  test('LedgerSigner231 gives transporter the type of the transport, not any', () => {
    const signer = new LedgerSigner231(new FixedAnswerTransport([]), 0);
    // Checked by `npm run ts:check`, as for LedgerSigner111.
    // @ts-expect-error `FixedAnswerTransport` has no `notAMethod`.
    const missing = signer.transporter.notAMethod;
    expect(missing).toBeUndefined();
  });

  test('LedgerSigner231 refuses a value that is not a Ledger transport', () => {
    // Checked by `npm run ts:check`: an empty object is not a Ledger `Transport`.
    // @ts-expect-error `{}` is not a Ledger `Transport`.
    const signer = new LedgerSigner231({}, 0);
    // At run time nothing is checked: the constructor does not use the transport.
    expect(signer.accountID).toBe(0);
  });

  // The expected paths below were computed with the functions of `starknet` on 2026-10-07.
  // They are also the values shown in the JSDoc examples of these functions.
  test('getLedgerPathBuffer111 returns the EIP2645 path of the v1.1.1 APP', () => {
    expect(getLedgerPathBuffer111(0)).toEqual(
      new Uint8Array([
        128, 0, 10, 85, 71, 65, 233, 201, 43, 206, 231, 219, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ])
    );
  });

  test('getLedgerPathBuffer111 returns 24 bytes when the application hash starts with a zero byte', () => {
    expect(getLedgerPathBuffer111(0, 'App135')).toEqual(
      new Uint8Array([
        128, 0, 10, 85, 71, 65, 233, 201, 0, 40, 206, 181, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ])
    );
  });

  test('getLedgerPathBuffer221 returns the EIP2645 path of the APPs from v2.2.1 to v2.4.3', () => {
    expect(getLedgerPathBuffer221(0)).toEqual(
      new Uint8Array([
        128, 0, 10, 85, 199, 65, 233, 201, 171, 206, 231, 219, 128, 0, 0, 0, 128, 0, 0, 0, 0, 0, 0,
        0,
      ])
    );
  });

  test('LedgerSigner is LedgerSigner111, as in starknet', () => {
    expect(LedgerSigner).toBe(LedgerSigner111);
  });

  test('getLedgerPathBuffer is getLedgerPathBuffer111, as in starknet', () => {
    expect(getLedgerPathBuffer).toBe(getLedgerPathBuffer111);
  });

  describe('signTxV3', () => {
    const gas = { max_amount: 1n, max_price_per_unit: 1n };
    const details: V3InvocationsSignerDetails = {
      walletAddress: '0x1',
      chainId: constants.StarknetChainId.SN_SEPOLIA,
      cairoVersion: '1',
      version: RPC.ETransactionVersion.V3,
      nonce: 0,
      tip: 0,
      paymasterData: [],
      accountDeploymentData: [],
      nonceDataAvailabilityMode: 'L1',
      feeDataAvailabilityMode: 'L1',
      resourceBounds: { l1_gas: gas, l2_gas: gas, l1_data_gas: gas },
    };
    const call = {
      contractAddress: '0x2',
      entrypoint: 'swap',
      calldata: Array.from({ length: 14 }, (_, i) => i),
    };

    test('LedgerSigner231 reads the signature in the answer to the last APDU', async () => {
      // to + selector + size of calldata + 14 felts = 17 felts, 7 by APDU
      const transport = new InvokeV3Transport(6, 3);
      const { hash, signature } = await new LedgerSigner231(transport, 0).signTxV3(details, [call]);
      expect(transport.callApdus).toEqual([
        [6, 0, 7],
        [6, 1, 7],
        [6, 1, 3],
      ]);
      expect(hash).toBe(7n);
      expect(signature).toMatchObject({ r: 8n, s: 9n });
    });

    test('LedgerSigner221 sends the parts of a call one after the other', async () => {
      // to + selector + 14 felts = 16 felts, 7 by APDU, then an APDU that ends the call
      const transport = new InvokeV3Transport(5, 4);
      const { hash, signature } = await new LedgerSigner221(transport, 0).signTxV3(details, [call]);
      expect(transport.callApdus).toEqual([
        [5, 0, 7],
        [5, 1, 7],
        [5, 1, 2],
        [5, 2, 0],
      ]);
      expect(hash).toBe(7n);
      expect(signature).toMatchObject({ r: 8n, s: 9n });
    });

    test('LedgerSigner231 sends paymasterData with P1 = 3 and accountDeploymentData with P1 = 4', async () => {
      const transport = new InvokeV3Transport(6, 3);
      await new LedgerSigner231(transport, 0).signTxV3(
        { ...details, paymasterData: [5], accountDeploymentData: [1, 2] },
        [call]
      );
      expect(transport.felts[3]).toEqual([5]);
      expect(transport.felts[4]).toEqual([1, 2]);
    });

    test('LedgerSigner221 sends paymasterData with P1 = 2 and accountDeploymentData with P1 = 3', async () => {
      const transport = new InvokeV3Transport(5, 4);
      await new LedgerSigner221(transport, 0).signTxV3(
        { ...details, paymasterData: [5], accountDeploymentData: [1, 2] },
        [call]
      );
      expect(transport.felts[2]).toEqual([5]);
      expect(transport.felts[3]).toEqual([1, 2]);
    });
  });
});
