// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC721 {
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function transferFrom(address from, address to, uint256 tokenId) external;
}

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
    event PurchaseExecuted(bytes32 indexed sweepId, address indexed target, uint256 value, bool success);
    event BatchExecuted(bytes32 indexed sweepId, uint256 total, uint256 succeeded, uint256 totalSpent);
    event NFTForwarded(address indexed nftContract, uint256 indexed tokenId, address indexed recipient);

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

    function batchExecutePurchases(
        bytes32 sweepId,
        address[] calldata targets,
        bytes[] calldata calldatas,
        uint256[] calldata values
    ) external onlySweepOwner(sweepId) {
        Sweep storage sweep = sweeps[sweepId];
        require(sweep.active, "Sweep not active");
        require(targets.length == calldatas.length && calldatas.length == values.length, "Length mismatch");
        require(targets.length > 0, "Empty batch");

        uint256 totalValue = 0;
        for (uint256 i = 0; i < values.length; i++) {
            totalValue += values[i];
        }
        require(sweep.balance >= totalValue, "Insufficient escrow balance");

        uint256 succeeded = 0;
        uint256 totalSpent = 0;

        for (uint256 i = 0; i < targets.length; i++) {
            sweep.balance -= values[i];
            (bool success, ) = targets[i].call{value: values[i]}(calldatas[i]);

            emit PurchaseExecuted(sweepId, targets[i], values[i], success);

            if (success) {
                succeeded++;
                totalSpent += values[i];
            } else {
                sweep.balance += values[i];
            }
        }

        emit BatchExecuted(sweepId, targets.length, succeeded, totalSpent);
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

    function forwardNFT(bytes32 sweepId, address nftContract, uint256 tokenId) external onlySweepOwner(sweepId) {
        IERC721(nftContract).transferFrom(address(this), msg.sender, tokenId);
        emit NFTForwarded(nftContract, tokenId, msg.sender);
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        return bytes4(keccak256("onERC1155Received(address,address,uint256,uint256,bytes)"));
    }

    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external pure returns (bytes4) {
        return bytes4(keccak256("onERC1155BatchReceived(address,address,uint256[],uint256[],bytes)"));
    }

    receive() external payable {}
}
