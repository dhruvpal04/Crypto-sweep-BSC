require('dotenv').config()
const { ethers } = require('ethers')
const { BigNumber, utils } = ethers

// ✅ BSC WebSocket provider (e.g., from Ankr, QuickNode, etc.)
const provider = new ethers.providers.WebSocketProvider(process.env.BSC_WSS)

const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider)

const confirmations = Number(process.env.CONFIRMATIONS || 1)
const vaultAddress = process.env.VAULT_ADDRESS
const chainId = 56 // ✅ Chain ID for BSC Mainnet
const CHECK_INTERVAL = 15000 // 15 seconds

const sweep = async () => {
  try {
    const balance = await wallet.getBalance()
    const bnbAmount = utils.formatEther(balance)
    console.log(`🔄 Checking balance: ${bnbAmount} BNB`)

    const gasPrice = await provider.getGasPrice()

    // ✅ Estimate gas dynamically with buffer
    const estimatedGas = await wallet.estimateGas({
      to: vaultAddress,
      value: balance,
    })
    const gasLimit = estimatedGas.mul(12).div(10) // +20% buffer
    const gasFee = gasPrice.mul(gasLimit)

    if (balance.lte(gasFee)) {
      console.log("⚠️ Not enough BNB to cover gas. Skipping.")
      return
    }

    const valueToSend = balance.sub(gasFee)
    const nonce = await wallet.getTransactionCount()

    const sweepTx = {
      to: vaultAddress,
      value: valueToSend,
      gasLimit,
      gasPrice,
      nonce,
      chainId,
    }

    console.log(`🚀 Sending ${utils.formatEther(valueToSend)} BNB to vault...`)
    const sentTx = await wallet.sendTransaction(sweepTx)

    console.log(`📨 TX Hash: ${sentTx.hash} – Waiting for confirmation...`)
    const receipt = await sentTx.wait(confirmations)

    if (receipt.status === 1) {
      console.log(`✅ Sweep confirmed in block ${receipt.blockNumber}`)
    } else {
      console.error("❌ Sweep transaction failed")
    }
  } catch (err) {
    console.error("⚠️ Error during sweep:", err)
  }
}

const main = async () => {
  const walletAddress = await wallet.getAddress()
  console.log(`🔁 Monitoring wallet ${walletAddress} on BSC...`)

  await sweep()
  setInterval(sweep, CHECK_INTERVAL)
}

main()
