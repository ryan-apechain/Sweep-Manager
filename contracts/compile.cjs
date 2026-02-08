const solc = require('solc');
const fs = require('fs');
const path = require('path');

const contractSource = fs.readFileSync(path.join(__dirname, 'SweepEscrow.sol'), 'utf8');

const input = {
  language: 'Solidity',
  sources: {
    'SweepEscrow.sol': {
      content: contractSource
    }
  },
  settings: {
    optimizer: {
      enabled: true,
      runs: 200
    },
    outputSelection: {
      '*': {
        '*': ['abi', 'evm.bytecode.object']
      }
    }
  }
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

if (output.errors) {
  const errors = output.errors.filter(e => e.severity === 'error');
  if (errors.length > 0) {
    console.error('Compilation errors:');
    errors.forEach(e => console.error(e.formattedMessage));
    process.exit(1);
  }
  output.errors.filter(e => e.severity === 'warning').forEach(w => {
    console.warn('Warning:', w.formattedMessage);
  });
}

const contract = output.contracts['SweepEscrow.sol']['SweepEscrow'];
const abi = contract.abi;
const bytecode = '0x' + contract.evm.bytecode.object;

const outputData = {
  abi,
  bytecode
};

const outputPath = path.join(__dirname, '..', 'client', 'src', 'lib', 'contract.ts');

const tsContent = `export const SWEEP_ESCROW_ABI = ${JSON.stringify(abi, null, 2)} as const;

export const SWEEP_ESCROW_BYTECODE = "${bytecode}" as const;
`;

fs.writeFileSync(outputPath, tsContent);
console.log('Contract compiled successfully!');
console.log('ABI and bytecode written to client/src/lib/contract.ts');
console.log(`ABI has ${abi.length} entries`);
console.log(`Bytecode length: ${bytecode.length} chars`);
