import React, { useRef, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useAuth } from "../../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../../theme/editorialTheme";
import EditorialAuthLayout from "../EditorialAuthLayout";
import { EditorialInlineNotice } from "../../ui/ConfirmModal";

const RegisterCard = () => {
  const { signup } = useAuth();
  const router = useRouter();

  const username = useRef();
  const email = useRef();
  const password = useRef();
  const confirmPassword = useRef();

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function registerUser(e) {
    e.preventDefault();
    const userVal = username.current?.value?.trim() || "";
    const emailVal = email.current?.value?.trim() || "";
    const passVal = password.current?.value || "";
    const confirmVal = confirmPassword.current?.value || "";

    if (!userVal || !emailVal || !passVal) {
      return setError("Please fill in all required fields.");
    }

    if (passVal !== confirmVal) {
      return setError("Passwords do not match.");
    }

    try {
      setError("");
      setLoading(true);
      await signup(userVal, emailVal, passVal);
      router.replace("/");
    } catch (err) {
      setLoading(false);
      setError(err?.message || "Failed to create an account.");
    }
  }

  return (
    <>
      <Head>
        <title>Create Account · JawaShelf</title>
      </Head>

      <EditorialAuthLayout
        title="Begin Your Reading Library"
        subtitle="Create a free JawaShelf account to build custom cloud shelves and save favourites."
        quote="Reading is essential for those who seek to rise above the ordinary."
        quoteAuthor="Jim Rohn"
      >
        <Box as="form" onSubmit={registerUser}>
          <Stack spacing={4}>
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
              <FormControl>
                <FormLabel
                  fontSize="xs"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                >
                  Display Name
                </FormLabel>
                <Input
                  ref={username}
                  placeholder="Jane Austen"
                  h="46px"
                  borderRadius="10px"
                  bg={EDITORIAL_TOKENS.colors.canvas}
                />
              </FormControl>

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
            </SimpleGrid>

            <FormControl>
              <FormLabel
                fontSize="xs"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.inkMuted}
              >
                Password
              </FormLabel>
              <Input
                ref={password}
                type="password"
                placeholder="At least 6 characters"
                h="46px"
                borderRadius="10px"
                bg={EDITORIAL_TOKENS.colors.canvas}
              />
            </FormControl>

            <FormControl>
              <FormLabel
                fontSize="xs"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.inkMuted}
              >
                Confirm Password
              </FormLabel>
              <Input
                ref={confirmPassword}
                type="password"
                placeholder="Re-enter password"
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
              Create Account
            </Button>

            <Text
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              textAlign="center"
              pt={1}
            >
              Already have an account?{" "}
              <Text
                as={NextLink}
                href="/account/login"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.accent}
                _hover={{ textDecoration: "underline" }}
              >
                Sign in
              </Text>
            </Text>
          </Stack>
        </Box>
      </EditorialAuthLayout>
    </>
  );
};

export default RegisterCard;
