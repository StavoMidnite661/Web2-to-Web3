// Deployment script for USD Stablecoin SOVR
const hre = require("hardhat");

async function main() {
  console.log("Deploying USDStablecoinSOVR...");

  // Deploy the stablecoin
  const USDStablecoinSOVR = await hre.ethers.getContractFactory("USDStablecoinSOVR");
  
  const stablecoin = await USDStablecoinSOVR.deploy(
    "USD Stablecoin SOVR", // name
    "usdSOVR" // symbol
  );

  await stablecoin.deployed();

  console.log("USDStablecoinSOVR deployed to:", stablecoin.address);
  
  // Set treasury to deployer (you can change this)
  const [deployer] = await hre.ethers.getSigners();
  console.log("Treasury set to:", deployer.address);

  // Wait for confirmations
  await stablecoin.deployTransaction.wait(5);
  
  console.log("Deployment confirmed!");
  console.log("Next steps:");
  console.log("1. Fund the contract with USD value (for peg maintenance)");
  console.log("2. Authorize major merchants for commerce use");
  console.log("3. Update frontend configuration with new contract address");
  
  return stablecoin.address;
}

main()
  .then((address) => {
    console.log("Success! Contract address:", address);
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });