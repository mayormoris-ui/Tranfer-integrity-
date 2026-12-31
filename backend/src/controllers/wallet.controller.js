import { getWalletByUserId } from "../services/wallet.service.js";
import { ApiError, successBody } from "../utils/api-error.js";

export const getMyWallet = async (req, res) => {
    const wallet = await getWalletByUserId(req.user.id);

    if (!wallet) {
        throw new ApiError(404, "NOT_FOUND", "Wallet not found");
    }

    res.status(200).json(successBody({
        wallet_number: wallet.wallet_number,
        currency: wallet.currency,
        balance: Number(wallet.balance_kobo)
    }));
};
