// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script} from "forge-std/Script.sol";
import {console} from "forge-std/console.sol";
import {CloakVest} from "../src/CloakVest.sol";
import {MockConfidentialToken} from "../src/MockConfidentialToken.sol";
import {MLDSAVerifier} from "mldsa-solidity/MLDSAVerifier.sol";
import {MLDSAKeyFactory} from "mldsa-solidity/MLDSAKeyFactory.sol";

contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("DEPLOYER_KEY");
        vm.startBroadcast(pk);

        MLDSAKeyFactory factory = new MLDSAKeyFactory();
        MLDSAVerifier verifier = new MLDSAVerifier(address(factory));
        MockConfidentialToken token = new MockConfidentialToken();
        CloakVest vest = new CloakVest(address(verifier), address(token));

        console.log("MLDSAKeyFactory:", address(factory));
        console.log("MLDSAVerifier:", address(verifier));
        console.log("MockConfidentialToken:", address(token));
        console.log("CloakVest:", address(vest));

        vm.stopBroadcast();
    }
}
