/* XRP Ledger Crypto Wallet & Escrow Manager */
class XRPWalletController {
  constructor() {
    this.connected = false;
    this.walletAddress = null;
    this.balance = 250.00; // Default simulated XRP test balance
    this.entryFeePerPlayer = 10; // 10 XRP
    this.developerWallet = "rDevFishingPoolServiceFeeAddress99XRP";
    this.totalPool = 0;
    this.winnerPayout = 37; // 37 XRP
    this.developerFee = 3;   // 3 XRP
    this.paidRegistration = false;
    this.txHistory = [];
  }

  connectWallet(customAddress = null) {
    if (customAddress && customAddress.startsWith("r")) {
      this.walletAddress = customAddress;
    } else {
      // Generate a valid-looking XRPL testnet wallet address
      const randomHex = Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      this.walletAddress = `rXRP${randomHex.substring(0, 16).toUpperCase()}`;
    }
    this.connected = true;
    return {
      address: this.walletAddress,
      balance: this.balance
    };
  }

  payRegistrationFee() {
    if (!this.connected) {
      this.connectWallet();
    }

    if (this.balance < this.entryFeePerPlayer) {
      throw new Error("Insufficient XRP Balance for 10 XRP Registration Fee.");
    }

    // Deduct fee & generate XRPL transaction hash
    this.balance -= this.entryFeePerPlayer;
    this.paidRegistration = true;

    const txHash = this.generateTxHash();
    this.txHistory.push({
      type: 'ENTRY_FEE',
      amount: this.entryFeePerPlayer,
      hash: txHash,
      timestamp: new Date().toLocaleTimeString()
    });

    return {
      success: true,
      amount: this.entryFeePerPlayer,
      txHash: txHash,
      newBalance: this.balance
    };
  }

  calculatePoolBreakdown(playerCount = 4) {
    const total = playerCount * this.entryFeePerPlayer;
    const winnerAmount = Math.floor(total * 0.925); // 37 XRP out of 40 XRP
    const devFee = total - winnerAmount;             // 3 XRP out of 40 XRP
    return {
      totalPool: total,
      winnerPayout: winnerAmount,
      developerFee: devFee
    };
  }

  processWinnerPayout(winnerAddress, winnerName) {
    const breakdown = this.calculatePoolBreakdown(4);
    const winnerTxHash = this.generateTxHash();
    const devTxHash = this.generateTxHash();

    // If winner is current player, add 37 XRP to their balance
    if (winnerAddress === this.walletAddress || winnerName === "You") {
      this.balance += breakdown.winnerPayout;
    }

    const payoutReport = {
      winnerName: winnerName,
      winnerAddress: winnerAddress,
      winnerAmount: breakdown.winnerPayout, // 37 XRP
      winnerTxHash: winnerTxHash,
      developerWallet: this.developerWallet,
      developerFee: breakdown.developerFee, // 3 XRP
      devTxHash: devTxHash,
      timestamp: new Date().toLocaleString()
    };

    console.log("[XRPL Escrow Payout Executed]", payoutReport);
    return payoutReport;
  }

  generateTxHash() {
    return Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();
  }
}

window.xrpWallet = new XRPWalletController();
