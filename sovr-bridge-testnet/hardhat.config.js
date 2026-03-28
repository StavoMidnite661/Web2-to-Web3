require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    base_sepolia: {
      url: "https://sepolia.base.org",
      chainId: 84532,
      accounts: process.env.BASE_TESTNET_PRIVATE_KEY ? [process.env.BASE_TESTNET_PRIVATE_KEY] : [],
      timeout: 60000,
      confirmations: 2,
    },
  },
};