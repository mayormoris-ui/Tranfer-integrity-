export const TREASURY_WALLET_NUMBER = "OW-TREASURY-0001";

// The system funding wallet belongs to no user and starts at zero. Its balance
// goes negative as it issues money, so all wallets together always add up to zero.
export const createTreasury = async (client) => {
    await client.query(
        `INSERT INTO wallets (user_id, wallet_type, wallet_number)
         VALUES (NULL, 'SYSTEM', $1)
         ON CONFLICT (wallet_number) DO NOTHING`,
        [TREASURY_WALLET_NUMBER]
    );
};
