// File: app/dashboard/payments/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CircleDollarSign,
  Download,
  Filter,
  Search,
  ArrowDown,
  ArrowUp,
  Info,
  ExternalLink,
  Copy,
} from "lucide-react";

// Mock data - would come from API
const transactions = [
  {
    id: "tx1",
    date: "2025-06-15",
    type: "payment", // payment, refund, withdrawal
    description: "Base payment for Summer Product Launch",
    campaignId: "1",
    campaignName: "Summer Product Launch",
    amount: 200,
    status: "completed", // pending, completed, failed
    txHash:
      "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
  },
  {
    id: "tx2",
    date: "2025-06-18",
    type: "payment",
    description: "Performance bonus for Summer Product Launch",
    campaignId: "1",
    campaignName: "Summer Product Launch",
    amount: 100,
    status: "completed",
    txHash:
      "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
  },
  {
    id: "tx3",
    date: "2025-06-20",
    type: "withdrawal",
    description: "Withdrawal to wallet",
    amount: 250,
    status: "pending",
    txHash:
      "0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba",
  },
  {
    id: "tx4",
    date: "2025-06-05",
    type: "payment",
    description: "Base payment for Crypto Education Series",
    campaignId: "2",
    campaignName: "Crypto Education Series",
    amount: 500,
    status: "completed",
    txHash:
      "0xfedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210",
  },
  {
    id: "tx5",
    date: "2025-06-08",
    type: "refund",
    description: "Refund for canceled Fitness Challenge",
    campaignId: "3",
    campaignName: "Fitness Challenge",
    amount: -150,
    status: "completed",
    txHash:
      "0x5432109876fedcba5432109876fedcba5432109876fedcba5432109876fedcba",
  },
];

const earningsSummary = {
  available: 400,
  pending: 150,
  total: 550,
  withdrawable: 250,
};

export default function PaymentsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("transactions");
  const [searchQuery, setSearchQuery] = useState("");
  const [transactionType, setTransactionType] = useState("all");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Filter and sort transactions
  const filteredTransactions = transactions
    .filter((tx) => {
      const matchesSearch =
        tx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.campaignName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.txHash.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType =
        transactionType === "all" || tx.type === transactionType;

      return matchesSearch && matchesType;
    })
    .sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });

  const handleCopyTxHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    // In a real app, show a toast notification
    alert("Transaction hash copied to clipboard");
  };

  const handleViewOnExplorer = (txHash: string) => {
    // In a real app, open the appropriate blockchain explorer
    window.open(`https://explorer.solana.com/tx/${txHash}`, "_blank");
  };

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Payments & Transactions</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Available Balance
                </p>
                <p className="text-2xl font-bold">
                  ${earningsSummary.available}
                </p>
              </div>
              <div className="bg-green-100 p-2 rounded-full">
                <CircleDollarSign className="h-5 w-5 text-green-500" />
              </div>
            </div>
            <Button className="w-full mt-4" size="sm">
              Withdraw Funds
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Pending Earnings
                </p>
                <p className="text-2xl font-bold">${earningsSummary.pending}</p>
              </div>
              <div className="bg-amber-100 p-2 rounded-full">
                <CircleDollarSign className="h-5 w-5 text-amber-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Earnings</p>
                <p className="text-2xl font-bold">${earningsSummary.total}</p>
              </div>
              <div className="bg-primary/10 p-2 rounded-full">
                <CircleDollarSign className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Withdrawable Now
                </p>
                <p className="text-2xl font-bold">
                  ${earningsSummary.withdrawable}
                </p>
              </div>
              <div className="bg-blue-100 p-2 rounded-full">
                <Download className="h-5 w-5 text-blue-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main content tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="transactions">Transaction History</TabsTrigger>
          <TabsTrigger value="earnings">Earnings Summary</TabsTrigger>
        </TabsList>

        {/* Transactions tab */}
        <TabsContent value="transactions" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <CardTitle>Transaction History</CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">
                    <Download className="h-4 w-4 mr-2" />
                    Export CSV
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Filters */}
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search transactions..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="flex gap-2">
                  <Select
                    value={transactionType}
                    onValueChange={setTransactionType}
                  >
                    <SelectTrigger className="w-[160px]">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="payment">Payments</SelectItem>
                      <SelectItem value="refund">Refunds</SelectItem>
                      <SelectItem value="withdrawal">Withdrawals</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      setSortDirection(
                        sortDirection === "desc" ? "asc" : "desc"
                      )
                    }
                  >
                    {sortDirection === "desc" ? (
                      <ArrowDown className="h-4 w-4" />
                    ) : (
                      <ArrowUp className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Transaction table */}
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTransactions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          <p className="text-muted-foreground">
                            No transactions found
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Try adjusting your search criteria
                          </p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredTransactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell>
                            {new Date(tx.date).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{tx.description}</div>
                            {tx.campaignName && (
                              <div className="text-sm text-muted-foreground">
                                Campaign: {tx.campaignName}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                tx.type === "payment"
                                  ? "default"
                                  : tx.type === "refund"
                                    ? "destructive"
                                    : "outline"
                              }
                            >
                              {tx.type === "payment"
                                ? "Payment"
                                : tx.type === "refund"
                                  ? "Refund"
                                  : "Withdrawal"}
                            </Badge>
                          </TableCell>
                          <TableCell
                            className={`text-right font-medium ${
                              tx.amount < 0 ? "text-red-500" : "text-green-500"
                            }`}
                          >
                            {tx.amount < 0 ? "-" : "+"}${Math.abs(tx.amount)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                tx.status === "completed"
                                  ? "default"
                                  : tx.status === "pending"
                                    ? "outline"
                                    : "destructive"
                              }
                              className={
                                tx.status === "completed"
                                  ? "bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100"
                                  : tx.status === "pending"
                                    ? "bg-amber-100 text-amber-800 dark:bg-amber-800 dark:text-amber-100"
                                    : ""
                              }
                            >
                              {tx.status === "completed"
                                ? "Completed"
                                : tx.status === "pending"
                                  ? "Pending"
                                  : "Failed"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Copy Transaction Hash"
                                onClick={() => handleCopyTxHash(tx.txHash)}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="View on Explorer"
                                onClick={() => handleViewOnExplorer(tx.txHash)}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Transaction details */}
              <div className="mt-4 p-4 border rounded-lg bg-muted/30">
                <div className="flex items-start">
                  <Info className="h-5 w-5 mr-2 mt-0.5 text-blue-500" />
                  <div>
                    <h4 className="font-medium text-sm">About Transactions</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      All transactions are recorded on the Solana blockchain for
                      transparency and security. Payments are processed
                      automatically when content is approved or performance
                      thresholds are met. Withdrawals are processed within 24
                      hours.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Earnings tab */}
        <TabsContent value="earnings" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <CardTitle>Earnings Summary</CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">
                    <Download className="h-4 w-4 mr-2" />
                    Export Report
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Earnings overview - this would be a chart in a real app */}
              <div className="border rounded-lg p-4 h-64 flex items-center justify-center mb-6">
                <p className="text-muted-foreground">
                  Earnings chart would be displayed here
                </p>
              </div>

              {/* Earnings by campaign */}
              <h3 className="font-medium text-lg mb-4">Earnings by Campaign</h3>
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaign</TableHead>
                      <TableHead className="text-right">
                        Base Payments
                      </TableHead>
                      <TableHead className="text-right">
                        Performance Bonuses
                      </TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell>
                        <div className="font-medium">Summer Product Launch</div>
                        <div className="text-sm text-muted-foreground">
                          Fashion Brand
                        </div>
                      </TableCell>
                      <TableCell className="text-right">$200</TableCell>
                      <TableCell className="text-right">$100</TableCell>
                      <TableCell className="text-right font-medium">
                        $300
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>
                        <div className="font-medium">
                          Crypto Education Series
                        </div>
                        <div className="text-sm text-muted-foreground">
                          BlockChain Inc
                        </div>
                      </TableCell>
                      <TableCell className="text-right">$500</TableCell>
                      <TableCell className="text-right">$0</TableCell>
                      <TableCell className="text-right font-medium">
                        $500
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>
                        <div className="font-medium">Fitness Challenge</div>
                        <div className="text-sm text-muted-foreground">
                          FitLife
                        </div>
                      </TableCell>
                      <TableCell className="text-right">$0</TableCell>
                      <TableCell className="text-right">$0</TableCell>
                      <TableCell className="text-right font-medium">
                        $0
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              {/* Tax information */}
              <div className="mt-6 p-4 border rounded-lg bg-muted/30">
                <div className="flex items-start">
                  <Info className="h-5 w-5 mr-2 mt-0.5 text-blue-500" />
                  <div>
                    <h4 className="font-medium">Tax Information</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      All earnings are subject to applicable taxes. You can
                      download your annual earnings report for tax purposes.
                      Please consult with a tax professional regarding your tax
                      obligations.
                    </p>
                    <Button variant="outline" size="sm" className="mt-2">
                      <Download className="h-4 w-4 mr-2" />
                      Download Tax Report
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
