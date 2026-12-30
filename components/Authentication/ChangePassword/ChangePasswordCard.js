import React, { useState, useRef } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useAuth } from "../../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../../theme/editorialTheme";
import EditorialAuthLayout from "../EditorialAuthLayout";
import { EditorialInlineNotice } from "../../ui/ConfirmModal";

const ChangePasswordCard = () => {
  const { changePassword } = useAuth();
  const router = useRouter();

  const email = useRef();

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const changeUserPassword = async (e) => {
    e.preventDefault();
    const emailVal = email.current?.value?.trim() || "";
    if (!emailVal) {
      return setError("Please enter your account email address.");
    }

    try {
      setError("");
      setLoading(true);
      await changePassword(emailVal);
      router.replace("/account/login");
    } catch {
      setLoading(false);
      setError("Could not send reset email. Please verify your email address.");
    }
  };

  return (
    <>
      <Head>
        <title>Reset Password · JawaShelf</title>
      </Head>

      <EditorialAuthLayout
        title="Reset Your Password"
        subtitle="Enter the email associated with your JawaShelf account and we will send reset instructions."
        quote="Books are a uniquely portable magic."
        quoteAuthor="Stephen King"
      >
        <Box as="form" onSubmit={changeUserPassword}>
          <Stack spacing={4}>
            <FormControl>
              <FormLabel
                fontSize="xs"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.inkMuted}
              >
                Email Address
              </FormLabel>
              <Input
                ref={email}
                type="email"
                placeholder="reader@example.com"
                h="46px"
                borderRadius="10px"
                bg={EDITORIAL_TOKENS.colors.canvas}
              />
            </FormControl>

            {error && <EditorialInlineNotice message={error} tone="error" />}

            <Button
              type="submit"
              variant="editorial"
              h="46px"
              w="100%"
              isLoading={loading}
            >
              Send Reset Instructions
            </Button>

            <Text
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              textAlign="center"
              pt={1}
            >
              Remembered your password?{" "}
              <Text
                as={NextLink}
                href="/account/login"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.accent}
                _hover={{ textDecoration: "underline" }}
              >
                Back to sign in
              </Text>
            </Text>
          </Stack>
        </Box>
      </EditorialAuthLayout>
    </>
  );
};

export default ChangePasswordCard;
