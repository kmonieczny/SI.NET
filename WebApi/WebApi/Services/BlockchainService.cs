using Microsoft.Extensions.Options;
using Nethereum.Web3;
using Nethereum.Web3.Accounts;
using System.Numerics;
using WebApi.Models;

public class BlockchainService
{
    private readonly Web3 _web3;
    private readonly string _contractAddress;
    private readonly string _abi = @"[
        { 'inputs': [ { 'internalType': 'address','name': 'sensor','type': 'address' },
                      { 'internalType': 'uint256','name': 'amount','type': 'uint256' } ],
          'name': 'rewardSensor',
          'outputs': [],
          'stateMutability': 'nonpayable',
          'type': 'function'
        },
        { 'constant': true, 'inputs': [ { 'name': '_owner', 'type': 'address' } ],
          'name': 'balanceOf',
          'outputs': [ { 'name': 'balance', 'type': 'uint256' } ],
          'stateMutability': 'view',
          'type': 'function'
        }
    ]";

    public BlockchainService(IOptions<BlockchainOptions> options)
    {
        var ops = options.Value;
        var account = new Account(ops.PrivateKey);
        _web3 = new Web3(account, ops.InfuraUrl);
        _contractAddress = ops.ContractAddress;
    }

    public async Task<string> RewardSensorAsync(string sensorAddress, decimal amount)
    {
        var contract = _web3.Eth.GetContract(_abi, _contractAddress);
        var rewardFunc = contract.GetFunction("rewardSensor");

        var amountWei = Web3.Convert.ToWei(amount); // convert decimal tokens to wei
        // Send transaction from the owner account
        return await rewardFunc.SendTransactionAsync(
            from: _web3.TransactionManager.Account.Address,
            gas: new Nethereum.Hex.HexTypes.HexBigInteger(300_000),
            value: null,
            sensorAddress,
            amountWei
        );
    }

    public async Task<decimal> GetBalanceAsync(string sensorAddress)
    {
        var contract = _web3.Eth.GetContract(_abi, _contractAddress);
        var balanceFunction = contract.GetFunction("balanceOf");
        var balanceWei = await balanceFunction.CallAsync<BigInteger>(sensorAddress);
        return Web3.Convert.FromWei(balanceWei);
    }
}
