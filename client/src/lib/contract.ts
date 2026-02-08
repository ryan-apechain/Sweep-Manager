export const SWEEP_ESCROW_ABI = [
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "Deposited",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "refunded",
        "type": "uint256"
      }
    ],
    "name": "SweepCancelled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "Withdrawn",
    "type": "event"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      }
    ],
    "name": "cancel",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      }
    ],
    "name": "deposit",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      }
    ],
    "name": "getBalance",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      }
    ],
    "name": "getSweep",
    "outputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "balance",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "totalDeposited",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "",
        "type": "bytes32"
      }
    ],
    "name": "sweeps",
    "outputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "balance",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "totalDeposited",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "sweepId",
        "type": "bytes32"
      }
    ],
    "name": "withdraw",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;

export const SWEEP_ESCROW_BYTECODE = "0x6080604052348015600e575f5ffd5b506106a68061001c5f395ff3fe608060405260043610610054575f3560e01c80633530abff146100585780638e19899e146100d65780638e739461146100f757806393031ce514610133578063b214faa514610181578063c4d252f514610194575b5f5ffd5b348015610063575f5ffd5b506100a561007236600461060b565b5f6020819052908152604090208054600182015460028301546003909301546001600160a01b0390921692909160ff1684565b604080516001600160a01b039095168552602085019390935291830152151560608201526080015b60405180910390f35b3480156100e1575f5ffd5b506100f56100f036600461060b565b6101b3565b005b348015610102575f5ffd5b5061012561011136600461060b565b5f9081526020819052604090206001015490565b6040519081526020016100cd565b34801561013e575f5ffd5b506100a561014d36600461060b565b5f9081526020819052604090208054600182015460028301546003909301546001600160a01b039092169390929160ff1690565b6100f561018f36600461060b565b610327565b34801561019f575f5ffd5b506100f56101ae36600461060b565b61048a565b5f8181526020819052604090205481906001600160a01b031633146101f35760405162461bcd60e51b81526004016101ea90610622565b60405180910390fd5b5f828152602081905260409020600181015461024a5760405162461bcd60e51b81526020600482015260166024820152754e6f2062616c616e636520746f20776974686472617760501b60448201526064016101ea565b6001810180545f9182905560038301805460ff19169055604051909190339083908381818185875af1925050503d805f81146102a1576040519150601f19603f3d011682016040523d82523d5f602084013e6102a6565b606091505b50509050806102e95760405162461bcd60e51b815260206004820152600f60248201526e151c985b9cd9995c8819985a5b1959608a1b60448201526064016101ea565b604051828152339086907f04eda370f8b8612fa7266d7ebbd41af9d694e19793fe9d9ff31b3ddbd99b08e19060200160405180910390a35050505050565b5f341161036b5760405162461bcd60e51b81526020600482015260126024820152714d757374206465706f7369742066756e647360701b60448201526064016101ea565b5f81815260208190526040902080546001600160a01b03166103ab5780546001600160a01b0319163317815560038101805460ff1916600117905561041d565b80546001600160a01b031633146103d45760405162461bcd60e51b81526004016101ea90610622565b600381015460ff1661041d5760405162461bcd60e51b815260206004820152601260248201527114ddd9595c081a5cc818d85b98d95b1b195960721b60448201526064016101ea565b34816001015f828254610430919061064b565b9250508190555034816002015f82825461044a919061064b565b9091555050604051348152339083907f87d4c0b5e30d6808bc8a94ba1c4d839b29d664151551a31753387ee9ef48429b9060200160405180910390a35050565b5f8181526020819052604090205481906001600160a01b031633146104c15760405162461bcd60e51b81526004016101ea90610622565b5f828152602081905260409020600381015460ff166105225760405162461bcd60e51b815260206004820152601760248201527f537765657020616c72656164792063616e63656c6c656400000000000000000060448201526064016101ea565b6001810180545f90915560038201805460ff1916905580156105ce576040515f90339083908381818185875af1925050503d805f811461057d576040519150601f19603f3d011682016040523d82523d5f602084013e610582565b606091505b50509050806105cc5760405162461bcd60e51b81526020600482015260166024820152751499599d5b99081d1c985b9cd9995c8819985a5b195960521b60448201526064016101ea565b505b604051818152339085907fe2b03665aad87fbb70401cca79523a2eafb4893cc9fef97738f9fd084e1b4b9d9060200160405180910390a350505050565b5f6020828403121561061b575f5ffd5b5035919050565b6020808252600f908201526e2737ba1039bbb2b2b81037bbb732b960891b604082015260600190565b8082018082111561066a57634e487b7160e01b5f52601160045260245ffd5b9291505056fea264697066735822122041f81a3b8897b989dcb12644fce08678fe2df5e7ed3f8b9a06e56ac91c6d9a3964736f6c63430008210033" as const;
