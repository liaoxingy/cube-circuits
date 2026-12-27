// Logic-only stand-ins. Omit this file when using the foundry simulation models.
module sky130_fd_sc_hd__nand2_1(input A, input B, output Y); assign Y=~(A&B); endmodule
module sky130_fd_sc_hd__inv_1(input A, output Y); assign Y=~A; endmodule
module sky130_fd_sc_hd__inv_4(input A, output Y); assign Y=~A; endmodule
module sky130_fd_sc_hd__fa_1(input A,input B,input CIN,output SUM,output COUT);
 assign SUM=A^B^CIN; assign COUT=(A&B)|(A&CIN)|(B&CIN);
endmodule
module sky130_fd_sc_hd__dfxtp_1(input D,input CLK,output reg Q); always @(posedge CLK) Q<=D; endmodule
