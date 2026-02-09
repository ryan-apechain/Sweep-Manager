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
        "indexed": false,
        "internalType": "uint256",
        "name": "total",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "succeeded",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "totalSpent",
        "type": "uint256"
      }
    ],
    "name": "BatchExecuted",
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
    "name": "Deposited",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "nftContract",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "recipient",
        "type": "address"
      }
    ],
    "name": "NFTForwarded",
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
        "name": "target",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "value",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "success",
        "type": "bool"
      }
    ],
    "name": "PurchaseExecuted",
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
      },
      {
        "internalType": "address[]",
        "name": "targets",
        "type": "address[]"
      },
      {
        "internalType": "bytes[]",
        "name": "calldatas",
        "type": "bytes[]"
      },
      {
        "internalType": "uint256[]",
        "name": "values",
        "type": "uint256[]"
      }
    ],
    "name": "batchExecutePurchases",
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
      },
      {
        "internalType": "address",
        "name": "nftContract",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "forwardNFT",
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
        "internalType": "address",
        "name": "",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      },
      {
        "internalType": "uint256[]",
        "name": "",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256[]",
        "name": "",
        "type": "uint256[]"
      },
      {
        "internalType": "bytes",
        "name": "",
        "type": "bytes"
      }
    ],
    "name": "onERC1155BatchReceived",
    "outputs": [
      {
        "internalType": "bytes4",
        "name": "",
        "type": "bytes4"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "bytes",
        "name": "",
        "type": "bytes"
      }
    ],
    "name": "onERC1155Received",
    "outputs": [
      {
        "internalType": "bytes4",
        "name": "",
        "type": "bytes4"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "bytes",
        "name": "",
        "type": "bytes"
      }
    ],
    "name": "onERC721Received",
    "outputs": [
      {
        "internalType": "bytes4",
        "name": "",
        "type": "bytes4"
      }
    ],
    "stateMutability": "pure",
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
  },
  {
    "stateMutability": "payable",
    "type": "receive"
  }
] as const;

export const SWEEP_ESCROW_BYTECODE = "0x6080604052348015600e575f5ffd5b5061109d8061001c5f395ff3fe60806040526004361061009d575f3560e01c806393031ce51161006257806393031ce5146101e6578063ad47bc8014610234578063b214faa514610253578063bc197c8114610266578063c4d252f5146102ad578063f23a6e61146102cc575f5ffd5b8063150b7a02146100a85780633530abff146100f15780638e19899e1461016a5780638e7394611461018b57806391b6310e146101c7575f5ffd5b366100a457005b5f5ffd5b3480156100b3575f5ffd5b506100d36100c2366004610c91565b630a85bd0160e11b95945050505050565b6040516001600160e01b031990911681526020015b60405180910390f35b3480156100fc575f5ffd5b5061013e61010b366004610cfb565b5f6020819052908152604090208054600182015460028301546003909301546001600160a01b0390921692909160ff1684565b604080516001600160a01b039095168552602085019390935291830152151560608201526080016100e8565b348015610175575f5ffd5b50610189610184366004610cfb565b610311565b005b348015610196575f5ffd5b506101b96101a5366004610cfb565b5f9081526020819052604090206001015490565b6040519081526020016100e8565b3480156101d2575f5ffd5b506101896101e1366004610d53565b610485565b3480156101f1575f5ffd5b5061013e610200366004610cfb565b5f9081526020819052604090208054600182015460028301546003909301546001600160a01b039092169390929160ff1690565b34801561023f575f5ffd5b5061018961024e366004610dfb565b610878565b610189610261366004610cfb565b61094d565b348015610271575f5ffd5b506100d3610280366004610e2e565b7fbc197c819b3e337a6f9652dd10becd7eef83032af3b9d958d3d42f669414662198975050505050505050565b3480156102b8575f5ffd5b506101896102c7366004610cfb565b610ab0565b3480156102d7575f5ffd5b506100d36102e6366004610eed565b7ff23a6e612e1ff4830e658fe43f4e3cb4a5f8170bd5d9e69fb5d7a7fa9e4fdf979695505050505050565b5f8181526020819052604090205481906001600160a01b031633146103515760405162461bcd60e51b815260040161034890610f60565b60405180910390fd5b5f82815260208190526040902060018101546103a85760405162461bcd60e51b81526020600482015260166024820152754e6f2062616c616e636520746f20776974686472617760501b6044820152606401610348565b6001810180545f9182905560038301805460ff19169055604051909190339083908381818185875af1925050503d805f81146103ff576040519150601f19603f3d011682016040523d82523d5f602084013e610404565b606091505b50509050806104475760405162461bcd60e51b815260206004820152600f60248201526e151c985b9cd9995c8819985a5b1959608a1b6044820152606401610348565b604051828152339086907f04eda370f8b8612fa7266d7ebbd41af9d694e19793fe9d9ff31b3ddbd99b08e19060200160405180910390a35050505050565b5f8781526020819052604090205487906001600160a01b031633146104bc5760405162461bcd60e51b815260040161034890610f60565b5f888152602081905260409020600381015460ff166105105760405162461bcd60e51b815260206004820152601060248201526f5377656570206e6f742061637469766560801b6044820152606401610348565b868514801561051e57508483145b61055c5760405162461bcd60e51b815260206004820152600f60248201526e098cadccee8d040dad2e6dac2e8c6d608b1b6044820152606401610348565b866105975760405162461bcd60e51b815260206004820152600b60248201526a08adae0e8f240c4c2e8c6d60ab1b6044820152606401610348565b5f805b848110156105d0578585828181106105b4576105b4610f89565b90506020020135826105c69190610fb1565b915060010161059a565b5080826001015410156106255760405162461bcd60e51b815260206004820152601b60248201527f496e73756666696369656e7420657363726f772062616c616e636500000000006044820152606401610348565b5f80805b8a8110156108265787878281811061064357610643610f89565b90506020020135856001015f82825461065c9190610fca565b909155505f90508c8c8381811061067557610675610f89565b905060200201602081019061068a9190610fdd565b6001600160a01b03168989848181106106a5576106a5610f89565b905060200201358c8c858181106106be576106be610f89565b90506020028101906106d09190610ffd565b6040516106de929190611040565b5f6040518083038185875af1925050503d805f8114610718576040519150601f19603f3d011682016040523d82523d5f602084013e61071d565b606091505b505090508c8c8381811061073357610733610f89565b90506020020160208101906107489190610fdd565b6001600160a01b03168e7f876af966adbb4f3f6b4419c59af2585d63c053c1fa491c260228271928926b9e8b8b8681811061078557610785610f89565b90506020020135846040516107a69291909182521515602082015260400190565b60405180910390a380156107ec57836107be8161104f565b9450508888838181106107d3576107d3610f89565b90506020020135836107e59190610fb1565b925061081d565b8888838181106107fe576107fe610f89565b90506020020135866001015f8282546108179190610fb1565b90915550505b50600101610629565b50604080518b8152602081018490529081018290528c907f0675332a644c071f06b60a0d8bc7c5a8856591fa2627d46f2e1274e7a9b98ba59060600160405180910390a2505050505050505050505050565b5f8381526020819052604090205483906001600160a01b031633146108af5760405162461bcd60e51b815260040161034890610f60565b6040516323b872dd60e01b8152306004820152336024820152604481018390526001600160a01b038416906323b872dd906064015f604051808303815f87803b1580156108fa575f5ffd5b505af115801561090c573d5f5f3e3d5ffd5b50506040513392508491506001600160a01b038616907f8d50ac14087333e1a9f9cc0ccdae44646d3b21271f0cf1b99b5c38e253b032a7905f90a450505050565b5f34116109915760405162461bcd60e51b81526020600482015260126024820152714d757374206465706f7369742066756e647360701b6044820152606401610348565b5f81815260208190526040902080546001600160a01b03166109d15780546001600160a01b0319163317815560038101805460ff19166001179055610a43565b80546001600160a01b031633146109fa5760405162461bcd60e51b815260040161034890610f60565b600381015460ff16610a435760405162461bcd60e51b815260206004820152601260248201527114ddd9595c081a5cc818d85b98d95b1b195960721b6044820152606401610348565b34816001015f828254610a569190610fb1565b9250508190555034816002015f828254610a709190610fb1565b9091555050604051348152339083907f87d4c0b5e30d6808bc8a94ba1c4d839b29d664151551a31753387ee9ef48429b9060200160405180910390a35050565b5f8181526020819052604090205481906001600160a01b03163314610ae75760405162461bcd60e51b815260040161034890610f60565b5f828152602081905260409020600381015460ff16610b485760405162461bcd60e51b815260206004820152601760248201527f537765657020616c72656164792063616e63656c6c65640000000000000000006044820152606401610348565b6001810180545f90915560038201805460ff191690558015610bf4576040515f90339083908381818185875af1925050503d805f8114610ba3576040519150601f19603f3d011682016040523d82523d5f602084013e610ba8565b606091505b5050905080610bf25760405162461bcd60e51b81526020600482015260166024820152751499599d5b99081d1c985b9cd9995c8819985a5b195960521b6044820152606401610348565b505b604051818152339085907fe2b03665aad87fbb70401cca79523a2eafb4893cc9fef97738f9fd084e1b4b9d9060200160405180910390a350505050565b80356001600160a01b0381168114610c47575f5ffd5b919050565b5f5f83601f840112610c5c575f5ffd5b50813567ffffffffffffffff811115610c73575f5ffd5b602083019150836020828501011115610c8a575f5ffd5b9250929050565b5f5f5f5f5f60808688031215610ca5575f5ffd5b610cae86610c31565b9450610cbc60208701610c31565b935060408601359250606086013567ffffffffffffffff811115610cde575f5ffd5b610cea88828901610c4c565b969995985093965092949392505050565b5f60208284031215610d0b575f5ffd5b5035919050565b5f5f83601f840112610d22575f5ffd5b50813567ffffffffffffffff811115610d39575f5ffd5b6020830191508360208260051b8501011115610c8a575f5ffd5b5f5f5f5f5f5f5f6080888a031215610d69575f5ffd5b87359650602088013567ffffffffffffffff811115610d86575f5ffd5b610d928a828b01610d12565b909750955050604088013567ffffffffffffffff811115610db1575f5ffd5b610dbd8a828b01610d12565b909550935050606088013567ffffffffffffffff811115610ddc575f5ffd5b610de88a828b01610d12565b989b979a50959850939692959293505050565b5f5f5f60608486031215610e0d575f5ffd5b83359250610e1d60208501610c31565b929592945050506040919091013590565b5f5f5f5f5f5f5f5f60a0898b031215610e45575f5ffd5b610e4e89610c31565b9750610e5c60208a01610c31565b9650604089013567ffffffffffffffff811115610e77575f5ffd5b610e838b828c01610d12565b909750955050606089013567ffffffffffffffff811115610ea2575f5ffd5b610eae8b828c01610d12565b909550935050608089013567ffffffffffffffff811115610ecd575f5ffd5b610ed98b828c01610c4c565b999c989b5096995094979396929594505050565b5f5f5f5f5f5f60a08789031215610f02575f5ffd5b610f0b87610c31565b9550610f1960208801610c31565b94506040870135935060608701359250608087013567ffffffffffffffff811115610f42575f5ffd5b610f4e89828a01610c4c565b979a9699509497509295939492505050565b6020808252600f908201526e2737ba1039bbb2b2b81037bbb732b960891b604082015260600190565b634e487b7160e01b5f52603260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b80820180821115610fc457610fc4610f9d565b92915050565b81810381811115610fc457610fc4610f9d565b5f60208284031215610fed575f5ffd5b610ff682610c31565b9392505050565b5f5f8335601e19843603018112611012575f5ffd5b83018035915067ffffffffffffffff82111561102c575f5ffd5b602001915036819003821315610c8a575f5ffd5b818382375f9101908152919050565b5f6001820161106057611060610f9d565b506001019056fea2646970667358221220da59d3eeb021f6fb01560d1a88e16d146f4d15dfc5c319b5cb308f7c3d9ca28064736f6c63430008210033" as const;
