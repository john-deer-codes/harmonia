// File: app/dashboard/payments/page.tsx
"use client";

import { useState, useEffect } from "react";
import toast from "react-hot-toast";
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
  Wallet,
  TrendingUp,
  Clock,
  ChevronRight,
  CalendarRange,
  MoreHorizontal,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/utils/ts-merge";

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
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [txDetailsDialogOpen, setTxDetailsDialogOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [dateRange, setDateRange] = useState("all");

  // Filter and sort transactions
  const filteredTransactions = transactions
    .filter((tx) => {
      const matchesSearch =
        searchQuery === "" ||
        tx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.campaignName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.txHash.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType =
        transactionType === "all" || tx.type === transactionType;

      // Add date range filtering (this is a mock implementation)
      let matchesDateRange = true;
      if (dateRange !== "all") {
        const txDate = new Date(tx.date);
        const today = new Date();
        if (dateRange === "week") {
          const oneWeekAgo = new Date();
          oneWeekAgo.setDate(today.getDate() - 7);
          matchesDateRange = txDate >= oneWeekAgo;
        } else if (dateRange === "month") {
          const oneMonthAgo = new Date();
          oneMonthAgo.setMonth(today.getMonth() - 1);
          matchesDateRange = txDate >= oneMonthAgo;
        }
      }

      return matchesSearch && matchesType && matchesDateRange;
    })
    .sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });

  const handleCopyTxHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    toast.success("Transaction hash copied to clipboard");
  };

  const handleViewOnExplorer = (txHash: string) => {
    // In a real app, open the appropriate blockchain explorer
    window.open(`https://explorer.solana.com/tx/${txHash}`, "_blank");
  };

  const handleWithdrawFunds = async () => {
    try {
      setIsWithdrawing(true);
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));
      // Success - in a real app, this would be an actual API call
      setWithdrawDialogOpen(false);
      toast.success("Withdrawal initiated successfully!");
    } catch (error) {
      console.error("Withdrawal failed:", error);
    } finally {
      setIsWithdrawing(false);
    }
  };

  const openTxDetails = (tx: any) => {
    setSelectedTx(tx);
    setTxDetailsDialogOpen(true);
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto py-8 px-4">
        <h1 className="text-3xl font-bold mb-8 text-blue-100">
          Payments & Transactions
        </h1>

        {/* Summary cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="bg-neutral-900 border border-neutral-800 shadow-lg hover:border-blue-500/20 transition-all duration-300">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-neutral-400">Available Balance</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.available}
                  </p>
                </div>
                <div className="bg-blue-500/10 p-3 rounded-full">
                  <Wallet className="h-5 w-5 text-blue-400" />
                </div>
              </div>
              <Button
                className="w-full mt-4 bg-blue-500 text-white hover:bg-blue-600 rounded-full transition-colors"
                onClick={() => setWithdrawDialogOpen(true)}
              >
                Withdraw Funds
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-neutral-900 border border-neutral-800 shadow-lg hover:border-amber-500/20 transition-all">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-neutral-400">Pending Earnings</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.pending}
                  </p>
                </div>
                <div className="bg-amber-500/10 p-3 rounded-full">
                  <Clock className="h-5 w-5 text-amber-400" />
                </div>
              </div>
              <div className="mt-4 text-xs text-neutral-400">
                Expected release in 3-5 days
              </div>
            </CardContent>
          </Card>

          <Card className="bg-neutral-900 border border-neutral-800 shadow-lg hover:border-emerald-500/20 transition-all">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-neutral-400">Total Earnings</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.total}
                  </p>
                </div>
                <div className="bg-emerald-500/10 p-3 rounded-full">
                  <TrendingUp className="h-5 w-5 text-emerald-400" />
                </div>
              </div>
              <div className="mt-4 text-xs text-neutral-400">
                <span className="text-emerald-400">↑ 15%</span> from last month
              </div>
            </CardContent>
          </Card>

          <Card className="bg-neutral-900 border border-neutral-800 shadow-lg hover:border-purple-500/20 transition-all">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-neutral-400">Withdrawable Now</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.withdrawable}
                  </p>
                </div>
                <div className="bg-purple-500/10 p-3 rounded-full">
                  <CircleDollarSign className="h-5 w-5 text-purple-400" />
                </div>
              </div>
              <div className="mt-4 text-xs text-neutral-400">
                No withdrawal fee
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main content tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-neutral-900 border border-neutral-800 p-1 rounded-full mb-2">
            <TabsTrigger
              value="transactions"
              className="rounded-full data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              Transaction History
            </TabsTrigger>
            <TabsTrigger
              value="earnings"
              className="rounded-full data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              Earnings Summary
            </TabsTrigger>
          </TabsList>

          {/* Transactions tab */}
          <TabsContent value="transactions" className="mt-6">
            <Card className="bg-neutral-900 border border-neutral-800 shadow-lg rounded-xl overflow-hidden">
              <CardHeader className="border-b border-neutral-800">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <CardTitle className="text-blue-100">
                    Transaction History
                  </CardTitle>
                  <div className="flex gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="bg-transparent border-neutral-700 text-neutral-300 hover:text-white hover:border-blue-500 rounded-full"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Export CSV
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent className="bg-neutral-800 text-white border-neutral-700">
                          Download transaction history
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                {/* Filters */}
                <div className="flex flex-col md:flex-row gap-4 mb-6">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                    <Input
                      placeholder="Search transactions..."
                      className="pl-10 bg-neutral-800 border-neutral-700 focus:border-blue-500 rounded-full text-neutral-300"
                      value={searchQuery}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setSearchQuery(e.target.value)
                      }
                    />
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    <Select
                      value={transactionType}
                      onValueChange={setTransactionType}
                    >
                      <SelectTrigger className="w-[160px] bg-neutral-800 border-neutral-700 focus:border-blue-500 rounded-full text-neutral-300">
                        <Filter className="h-4 w-4 mr-2 text-neutral-500" />
                        <SelectValue placeholder="Type" />
                      </SelectTrigger>
                      <SelectContent className="bg-neutral-800 border-neutral-700 text-white">
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="payment">Payments</SelectItem>
                        <SelectItem value="refund">Refunds</SelectItem>
                        <SelectItem value="withdrawal">Withdrawals</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={dateRange} onValueChange={setDateRange}>
                      <SelectTrigger className="w-[160px] bg-neutral-800 border-neutral-700 focus:border-blue-500 rounded-full text-neutral-300">
                        <CalendarRange className="h-4 w-4 mr-2 text-neutral-500" />
                        <SelectValue placeholder="Time Frame" />
                      </SelectTrigger>
                      <SelectContent className="bg-neutral-800 border-neutral-700 text-white">
                        <SelectItem value="all">All Time</SelectItem>
                        <SelectItem value="week">Last 7 Days</SelectItem>
                        <SelectItem value="month">Last 30 Days</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      variant="outline"
                      size="icon"
                      className="bg-neutral-800 border-neutral-700 focus:border-blue-500 hover:bg-neutral-700 rounded-full text-neutral-300"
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
                <div className="rounded-xl border border-neutral-800 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-neutral-800/50">
                      <TableRow className="border-b-neutral-800 hover:bg-neutral-800/50">
                        <TableHead className="text-neutral-400">Date</TableHead>
                        <TableHead className="text-neutral-400">
                          Description
                        </TableHead>
                        <TableHead className="text-neutral-400">Type</TableHead>
                        <TableHead className="text-neutral-400 text-right">
                          Amount
                        </TableHead>
                        <TableHead className="text-neutral-400">
                          Status
                        </TableHead>
                        <TableHead className="text-neutral-400 text-right"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTransactions.length === 0 ? (
                        <TableRow className="hover:bg-neutral-800/20 border-b border-neutral-800">
                          <TableCell colSpan={6} className="text-center py-12">
                            <div className="flex flex-col items-center justify-center">
                              <div className="bg-neutral-800 p-3 rounded-full mb-4">
                                <SearchIcon className="h-6 w-6 text-neutral-500" />
                              </div>
                              <p className="text-white font-medium">
                                No transactions found
                              </p>
                              <p className="text-sm text-neutral-400 mt-1">
                                Try adjusting your search criteria
                              </p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredTransactions.map((tx) => (
                          <TableRow
                            key={tx.id}
                            className="hover:bg-neutral-800/20 border-b border-neutral-800 cursor-pointer"
                            onClick={() => openTxDetails(tx)}
                          >
                            <TableCell className="py-4 text-neutral-300">
                              {new Date(tx.date).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="py-4">
                              <div className="font-medium text-white">
                                {tx.description}
                              </div>
                              {tx.campaignName && (
                                <div className="text-sm text-neutral-400">
                                  Campaign: {tx.campaignName}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="py-4">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "bg-transparent border-0 text-sm font-medium rounded-full px-3 py-1",
                                  tx.type === "payment"
                                    ? "bg-blue-500/20 text-blue-400"
                                    : tx.type === "refund"
                                      ? "bg-red-500/20 text-red-400"
                                      : "bg-emerald-500/20 text-emerald-400"
                                )}
                              >
                                {tx.type === "payment"
                                  ? "Payment"
                                  : tx.type === "refund"
                                    ? "Refund"
                                    : "Withdrawal"}
                              </Badge>
                            </TableCell>
                            <TableCell
                              className={cn(
                                "text-right font-medium py-4",
                                tx.amount < 0
                                  ? "text-red-400"
                                  : "text-emerald-400"
                              )}
                            >
                              {tx.amount < 0 ? "-" : "+"}${Math.abs(tx.amount)}
                            </TableCell>
                            <TableCell className="py-4">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "border-0 text-sm font-medium rounded-full px-3 py-1",
                                  tx.status === "completed"
                                    ? "bg-emerald-500/20 text-emerald-400"
                                    : tx.status === "pending"
                                      ? "bg-amber-500/20 text-amber-400"
                                      : "bg-red-500/20 text-red-400"
                                )}
                              >
                                {tx.status === "completed"
                                  ? "Completed"
                                  : tx.status === "pending"
                                    ? "Pending"
                                    : "Failed"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right py-4">
                              <div className="flex justify-end items-center">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800"
                                  onClick={(
                                    e: React.MouseEvent<HTMLButtonElement>
                                  ) => {
                                    e.stopPropagation();
                                    handleCopyTxHash(tx.txHash);
                                  }}
                                >
                                  <Copy className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800"
                                  onClick={(
                                    e: React.MouseEvent<HTMLButtonElement>
                                  ) => {
                                    e.stopPropagation();
                                    handleViewOnExplorer(tx.txHash);
                                  }}
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </Button>
                                <ChevronRight className="h-4 w-4 text-neutral-500 ml-1" />
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Transaction details */}
                <div className="mt-6 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20">
                  <div className="flex items-start">
                    <Info className="h-5 w-5 mr-3 mt-0.5 text-blue-400 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-blue-100 mb-1">
                        About Transactions
                      </h4>
                      <p className="text-sm text-neutral-300">
                        All transactions are recorded on the Solana blockchain
                        for transparency and security. Payments are processed
                        automatically when content is approved or performance
                        thresholds are met.{" "}
                        <span className="text-blue-400">
                          Withdrawals are processed within 24 hours.
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Earnings tab */}
          <TabsContent value="earnings" className="mt-6">
            <Card className="bg-neutral-900 border border-neutral-800 shadow-lg rounded-xl overflow-hidden">
              <CardHeader className="border-b border-neutral-800">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <CardTitle className="text-blue-100">
                    Earnings Summary
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-transparent border-neutral-700 text-neutral-300 hover:text-white hover:border-blue-500 rounded-full"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Export Report
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                {/* Earnings overview - this would be a chart in a real app */}
                <div className="border border-neutral-800 rounded-xl p-4 h-72 bg-neutral-900/50 flex items-center justify-center mb-6">
                  <div className="text-center">
                    <TrendingUp className="h-10 w-10 text-blue-400 mx-auto mb-4" />
                    <p className="text-neutral-300 max-w-sm">
                      Your earnings visualization would be displayed here
                    </p>
                  </div>
                </div>

                {/* Earnings by campaign */}
                <h3 className="font-medium text-lg text-blue-100 mb-4">
                  Earnings by Campaign
                </h3>
                <div className="rounded-xl border border-neutral-800 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-neutral-800/50">
                      <TableRow className="border-b-neutral-800 hover:bg-neutral-800/50">
                        <TableHead className="text-neutral-400">
                          Campaign
                        </TableHead>
                        <TableHead className="text-neutral-400 text-right">
                          Base Payments
                        </TableHead>
                        <TableHead className="text-neutral-400 text-right">
                          Performance Bonuses
                        </TableHead>
                        <TableHead className="text-neutral-400 text-right">
                          Total
                        </TableHead>
                        <TableHead className="text-neutral-400 text-right"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow className="hover:bg-neutral-800/20 border-b border-neutral-800">
                        <TableCell className="py-4">
                          <div className="font-medium text-white">
                            Summer Product Launch
                          </div>
                          <div className="text-sm text-neutral-400">
                            Fashion Brand
                          </div>
                        </TableCell>
                        <TableCell className="text-right py-4 text-neutral-300">
                          $200
                        </TableCell>
                        <TableCell className="text-right py-4 text-neutral-300">
                          $100
                        </TableCell>
                        <TableCell className="text-right py-4 font-medium text-emerald-400">
                          $300
                        </TableCell>
                        <TableCell className="text-right py-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800"
                            onClick={() => {}}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                      <TableRow className="hover:bg-neutral-800/20 border-b border-neutral-800">
                        <TableCell className="py-4">
                          <div className="font-medium text-white">
                            Crypto Education Series
                          </div>
                          <div className="text-sm text-neutral-400">
                            BlockChain Inc
                          </div>
                        </TableCell>
                        <TableCell className="text-right py-4 text-neutral-300">
                          $500
                        </TableCell>
                        <TableCell className="text-right py-4 text-neutral-300">
                          $0
                        </TableCell>
                        <TableCell className="text-right py-4 font-medium text-emerald-400">
                          $500
                        </TableCell>
                        <TableCell className="text-right py-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800"
                            onClick={() => {}}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                      <TableRow className="hover:bg-neutral-800/20 border-b border-neutral-800">
                        <TableCell className="py-4">
                          <div className="font-medium text-white">
                            Fitness Challenge
                          </div>
                          <div className="text-sm text-neutral-400">
                            FitLife
                          </div>
                        </TableCell>
                        <TableCell className="text-right py-4 text-neutral-300">
                          $0
                        </TableCell>
                        <TableCell className="text-right py-4 text-neutral-300">
                          $0
                        </TableCell>
                        <TableCell className="text-right py-4 font-medium text-neutral-300">
                          $0
                        </TableCell>
                        <TableCell className="text-right py-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800"
                            onClick={() => {}}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                {/* Tax information */}
                <div className="mt-6 p-4 rounded-xl bg-neutral-800/50 border border-neutral-700">
                  <div className="flex items-start">
                    <AlertCircle className="h-5 w-5 mr-3 mt-0.5 text-amber-400 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-white mb-1">
                        Tax Information
                      </h4>
                      <p className="text-sm text-neutral-300 mb-3">
                        All earnings are subject to applicable taxes. You can
                        download your annual earnings report for tax purposes.
                        Please consult with a tax professional regarding your
                        tax obligations.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="bg-transparent border-neutral-700 text-neutral-300 hover:text-white hover:border-blue-500 rounded-full"
                      >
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

      {/* Withdraw Dialog */}
      <Dialog open={withdrawDialogOpen} onOpenChange={setWithdrawDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-xl border border-neutral-800 bg-black shadow-lg">
          <DialogHeader className="space-y-3">
            <DialogTitle className="flex items-center text-xl font-semibold text-white">
              <Wallet className="mr-2 h-5 w-5 text-blue-400" />
              Withdraw Funds
            </DialogTitle>
            <DialogDescription className="text-neutral-400">
              You're about to withdraw ${earningsSummary.withdrawable} to your
              connected wallet. This transaction will be processed on the Solana
              blockchain.
            </DialogDescription>
          </DialogHeader>

          {/* Information container */}
          <div className="relative my-2 overflow-hidden rounded-lg bg-neutral-900 p-4 border border-neutral-800">
            <div className="text-sm text-neutral-300">
              <div className="flex justify-between mb-2">
                <span>Amount:</span>
                <span className="font-medium text-white">
                  ${earningsSummary.withdrawable}
                </span>
              </div>
              <div className="flex justify-between mb-2">
                <span>Network Fee:</span>
                <span className="font-medium text-white">$0.00</span>
              </div>
              <div className="flex justify-between mb-2">
                <span>Platform Fee:</span>
                <span className="font-medium text-white">$0.00</span>
              </div>
              <div className="h-px bg-neutral-800 my-2"></div>
              <div className="flex justify-between">
                <span>Total to Receive:</span>
                <span className="font-medium text-emerald-400">
                  ${earningsSummary.withdrawable}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-start">
            <Info className="h-4 w-4 mr-2 mt-0.5 text-blue-400 flex-shrink-0" />
            <div className="text-xs text-neutral-400">
              Withdrawals are typically processed within 24 hours. You'll
              receive a notification once the transaction is complete.
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              onClick={() => setWithdrawDialogOpen(false)}
              className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
              disabled={isWithdrawing}
            >
              Cancel
            </button>
            <button
              onClick={handleWithdrawFunds}
              className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
              disabled={isWithdrawing}
            >
              {isWithdrawing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Confirm Withdrawal"
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transaction Details Dialog */}
      {selectedTx && (
        <Dialog
          open={txDetailsDialogOpen}
          onOpenChange={setTxDetailsDialogOpen}
        >
          <DialogContent className="sm:max-w-md rounded-xl border border-neutral-800 bg-black shadow-lg">
            <DialogHeader className="space-y-3">
              <DialogTitle className="flex items-center text-xl font-semibold text-white">
                Transaction Details
              </DialogTitle>
              <DialogDescription className="text-neutral-400">
                Details for transaction ID: {selectedTx.id}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-sm text-neutral-400">Description</div>
                <div className="font-medium text-white">
                  {selectedTx.description}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-sm text-neutral-400">Date</div>
                  <div className="font-medium text-white">
                    {new Date(selectedTx.date).toLocaleDateString()}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-sm text-neutral-400">Amount</div>
                  <div
                    className={`font-medium ${selectedTx.amount < 0 ? "text-red-400" : "text-emerald-400"}`}
                  >
                    {selectedTx.amount < 0 ? "-" : "+"}$
                    {Math.abs(selectedTx.amount)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-sm text-neutral-400">Type</div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "bg-transparent border-0 text-sm font-medium rounded-full px-3 py-1",
                      selectedTx.type === "payment"
                        ? "bg-blue-500/20 text-blue-400"
                        : selectedTx.type === "refund"
                          ? "bg-red-500/20 text-red-400"
                          : "bg-emerald-500/20 text-emerald-400"
                    )}
                  >
                    {selectedTx.type === "payment"
                      ? "Payment"
                      : selectedTx.type === "refund"
                        ? "Refund"
                        : "Withdrawal"}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <div className="text-sm text-neutral-400">Status</div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "border-0 text-sm font-medium rounded-full px-3 py-1",
                      selectedTx.status === "completed"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : selectedTx.status === "pending"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-red-500/20 text-red-400"
                    )}
                  >
                    {selectedTx.status === "completed"
                      ? "Completed"
                      : selectedTx.status === "pending"
                        ? "Pending"
                        : "Failed"}
                  </Badge>
                </div>
              </div>

              {/* Transaction Hash */}
              <div className="space-y-2">
                <div className="text-sm text-neutral-400">Transaction Hash</div>
                <div className="flex items-center">
                  <div className="font-mono text-xs text-neutral-300 truncate bg-neutral-900 p-3 rounded-lg border border-neutral-800 mr-2 flex-1">
                    {selectedTx.txHash}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full h-8 w-8 text-neutral-400 hover:text-white hover:bg-neutral-800"
                    onClick={() => handleCopyTxHash(selectedTx.txHash)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {selectedTx.campaignName && (
                <div className="space-y-2">
                  <div className="text-sm text-neutral-400">Campaign</div>
                  <div className="font-medium text-white">
                    {selectedTx.campaignName}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end mt-4">
              <Button
                variant="outline"
                onClick={() => setTxDetailsDialogOpen(false)}
                className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto"
              >
                Close
              </Button>
              <Button
                onClick={() => handleViewOnExplorer(selectedTx.txHash)}
                className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                View on Explorer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// Search icon component for empty state
const SearchIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);
