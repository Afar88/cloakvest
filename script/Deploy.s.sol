// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script} from "forge-std/Script.sol";
import {console} from "forge-std/console.sol";
import {CloakVest} from "../src/CloakVest.sol";
import {MockConfidentialToken} from "../src/MockConfidentialToken.sol";
import {HookeMLDSAVerifier} from "../src/HookeMLDSAVerifier.sol";

contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("DEPLOYER_KEY");
        vm.startBroadcast(pk);

        HookeMLDSAVerifier verifier = new HookeMLDSAVerifier();
        MockConfidentialToken token = new MockConfidentialToken();
        CloakVest vest = new CloakVest(address(verifier), address(token));

        console.log("HookeMLDSAVerifier:", address(verifier));
        console.log("MockConfidentialToken:", address(token));
        console.log("CloakVest:", address(vest));

        vm.stopBroadcast();
    }
}
