// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SweepEscrow {
    struct Sweep {
        address owner;
        uint256 balance;
        uint256 totalDeposited;
        bool active;
    }

    mapping(bytes32 => Sweep) public sweeps;

    event Deposited(bytes32 indexed sweepId, address indexed owner, uint256 amount);
    event Withdrawn(bytes32 indexed sweepId, address indexed owner, uint256 amount);
    event SweepCancelled(bytes32 indexed sweepId, address indexed owner, uint256 refunded);

    modifier onlySweepOwner(bytes32 sweepId) {
        require(sweeps[sweepId].owner == msg.sender, "Not sweep owner");
        _;
    }

    function deposit(bytes32 sweepId) external payable {
        require(msg.value > 0, "Must deposit funds");

        Sweep storage sweep = sweeps[sweepId];

        if (sweep.owner == address(0)) {
            sweep.owner = msg.sender;
            sweep.active = true;
        } else {
            require(sweep.owner == msg.sender, "Not sweep owner");
            require(sweep.active, "Sweep is cancelled");
        }

        sweep.balance += msg.value;
        sweep.totalDeposited += msg.value;

        emit Deposited(sweepId, msg.sender, msg.value);
    }

    function withdraw(bytes32 sweepId) external onlySweepOwner(sweepId) {
        Sweep storage sweep = sweeps[sweepId];
        require(sweep.balance > 0, "No balance to withdraw");

        uint256 amount = sweep.balance;
        sweep.balance = 0;
        sweep.active = false;

        (bool sent, ) = payable(msg.sender).call{value: amount}("");
        require(sent, "Transfer failed");

        emit Withdrawn(sweepId, msg.sender, amount);
    }

    function cancel(bytes32 sweepId) external onlySweepOwner(sweepId) {
        Sweep storage sweep = sweeps[sweepId];
        require(sweep.active, "Sweep already cancelled");

        uint256 refund = sweep.balance;
        sweep.balance = 0;
        sweep.active = false;

        if (refund > 0) {
            (bool sent, ) = payable(msg.sender).call{value: refund}("");
            require(sent, "Refund transfer failed");
        }

        emit SweepCancelled(sweepId, msg.sender, refund);
    }

    function getSweep(bytes32 sweepId) external view returns (
        address owner,
        uint256 balance,
        uint256 totalDeposited,
        bool active
    ) {
        Sweep storage sweep = sweeps[sweepId];
        return (sweep.owner, sweep.balance, sweep.totalDeposited, sweep.active);
    }

    function getBalance(bytes32 sweepId) external view returns (uint256) {
        return sweeps[sweepId].balance;
    }
}
