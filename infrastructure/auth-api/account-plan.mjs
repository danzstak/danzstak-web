// DanzStak's accounts (owner 1 Jan 2027: "there is a free account and there are paid $30 & $50"; "mangaer is $30 and server is $50
// a month"). The royalty desk is for Manager and Server accounts only ("you made the royalty desk free when its not its for manager
// accounts and server accoiut"). Neither paid plan is on sale yet, so today only the owner's own two accounts have them; a sold plan
// joins planOf. Public words never say which account a feature needs (owner, same day).
import { isHouseAccount } from "./house-accounts.mjs";

export const PLAN_PRICES = Object.freeze({ free: 0, manager: 30, server: 50 }); // US dollars a month
export const planOf = userId => (isHouseAccount(userId) ? "server" : "free");
export const hasRoyaltyDesk = userId => planOf(userId) !== "free";
