import { getWalletByUserId } from "../services/wallet.service.js";

export const getMyWallet = async (req, res) => {
    try {
        const userId = req.user.id;

        const wallet = await getWalletByUserId(userId);

        if (!wallet) {
            return res.status(404).json({
                message: "Wallet not found"
            });
        }

        return res.status(200).json({
            message: "Wallet retrieved successfully",
            wallet
        });

    } catch (error) {
        console.error("Wallet retrieval failed:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve wallet"
        });
    }
};